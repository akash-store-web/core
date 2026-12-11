"""HU022 (AKASH-227): avisar cuando reingresa un producto agotado."""
from datetime import timedelta

import httpx
import jwt
import pytest

from app import config
from app.models.aviso_reingreso import AvisoReingreso
from app.services import avisame, correo
from sqlalchemy.orm import Session
from tests.fabricas import dar_stock

PRODUCTO = {"categoria_id": 5, "nombre": "Roll-on de cuarzo", "descripcion": "Roll-on con chips de cuarzo natural.",
            "precio_base": "30.00"}


def _producto(client, auth, nombre="Roll-on de cuarzo", publicar=True):
    pid = client.post("/admin/productos", json={**PRODUCTO, "nombre": nombre}, headers=auth).json()["id"]
    vid = client.get(f"/admin/productos/{pid}/variantes", headers=auth).json()[0]["id"]
    client.put(f"/admin/productos/{pid}/variantes/{vid}", json={"nombre": "Amatista"}, headers=auth)
    if publicar:
        client.patch(f"/admin/productos/{pid}/publicado", json={"publicado": True}, headers=auth)
    return pid, vid


def _comprar(client, auth, vid, cantidad=5, numero="F001-1"):
    return client.post("/admin/compras", headers=auth, json={
        "proveedor": "Minerales", "proveedor_ruc": "20512345678", "tipo_comprobante": "factura",
        "numero_comprobante": numero, "fecha": "2026-12-01",
        "items": [{"variante_id": vid, "cantidad": cantidad, "costo_unitario": "5.00"}]})


def _suscribir(client, vid, correo="clienta@ejemplo.com"):
    return client.post("/avisame", json={"variante_id": vid, "correo": correo})


@pytest.fixture
def enviados(monkeypatch):
    lista = []
    monkeypatch.setattr(correo, "enviar_aviso_reingreso", lambda *a: lista.append(a))
    return lista


def _filas(engine):
    with Session(engine) as db:
        return db.query(AvisoReingreso).order_by(AvisoReingreso.id).all()


def _token(enviados, n=0):
    return enviados[n][4].split("token=")[1]


# --- Escenario 1 ---
def test_suscripcion_ok_no_pide_login(client, auth, engine):
    pid, vid = _producto(client, auth)
    r = _suscribir(client, vid, "Clienta@Ejemplo.com")
    assert r.status_code == 201
    assert r.json() == {"producto": "Roll-on de cuarzo", "variante": "Amatista"}
    fila = _filas(engine)[0]
    assert (fila.variante_id, fila.correo, fila.notificado) == (vid, "clienta@ejemplo.com", False)


# --- E3 ---
@pytest.mark.parametrize("valor", ["", "sin-arroba", "a@", "@b.com", "a b@c.com", "a@" + "b" * 250 + ".com"])
def test_correo_invalido_422(client, auth, valor):
    _, vid = _producto(client, auth)
    assert _suscribir(client, vid, valor).status_code == 422


def test_correo_ausente_422(client, auth):
    _, vid = _producto(client, auth)
    assert client.post("/avisame", json={"variante_id": vid}).status_code == 422


# --- E4 ---
def test_repetida_409_sin_duplicar_aunque_cambien_mayusculas(client, auth, engine):
    _, vid = _producto(client, auth)
    assert _suscribir(client, vid).status_code == 201
    assert _suscribir(client, vid, "CLIENTA@ejemplo.COM").status_code == 409
    assert len(_filas(engine)) == 1


# --- E5 ---
def test_variante_con_existencias_400(client, auth, engine):
    _, vid = _producto(client, auth)
    dar_stock(client, auth, vid, 2)
    assert _suscribir(client, vid).status_code == 400
    assert _filas(engine) == []


def test_variante_inexistente_404(client):
    assert _suscribir(client, 999).status_code == 404


def test_producto_no_publicado_404(client, auth):
    _, vid = _producto(client, auth, publicar=False)
    assert _suscribir(client, vid).status_code == 404


# --- límite 5 por día ---
def test_limite_de_5_por_dia_y_se_reinicia_al_dia_siguiente(client, auth, monkeypatch):
    vids = [_producto(client, auth, f"Producto {i}")[1] for i in range(6)]
    for v in vids[:5]:
        assert _suscribir(client, v).status_code == 201
    assert _suscribir(client, vids[5]).status_code == 429
    assert _suscribir(client, vids[5], "otra@ejemplo.com").status_code == 201  # otro correo no cuenta
    ahora = avisame._ahora()
    monkeypatch.setattr(avisame, "_ahora", lambda: ahora + timedelta(days=1))
    assert _suscribir(client, vids[5]).status_code == 201


def test_el_dia_se_cuenta_en_hora_de_lima(client, auth, monkeypatch):
    vids = [_producto(client, auth, f"Producto {i}")[1] for i in range(6)]
    from datetime import datetime, timezone
    # 02:00 UTC del 12-dic = 21:00 de Lima del 11-dic; 04:59 UTC aún es el mismo día de Lima.
    monkeypatch.setattr(avisame, "_ahora", lambda: datetime(2026, 12, 12, 2, 0, tzinfo=timezone.utc))
    for v in vids[:5]:
        assert _suscribir(client, v).status_code == 201
    monkeypatch.setattr(avisame, "_ahora", lambda: datetime(2026, 12, 12, 4, 59, tzinfo=timezone.utc))
    assert _suscribir(client, vids[5]).status_code == 429
    monkeypatch.setattr(avisame, "_ahora", lambda: datetime(2026, 12, 12, 5, 1, tzinfo=timezone.utc))
    assert _suscribir(client, vids[5]).status_code == 201


# --- Escenario 2 ---
def test_compra_que_reingresa_avisa_a_cada_suscrita(client, auth, enviados, engine):
    pid, vid = _producto(client, auth)
    _suscribir(client, vid, "a@ejemplo.com")
    _suscribir(client, vid, "b@ejemplo.com")
    assert _comprar(client, auth, vid).status_code == 201
    assert sorted(e[0] for e in enviados) == ["a@ejemplo.com", "b@ejemplo.com"]
    correo_a = next(e for e in enviados if e[0] == "a@ejemplo.com")
    assert correo_a[1:3] == ("Roll-on de cuarzo", "Amatista")
    assert correo_a[3] == f"{config.FRONTEND_URL}/catalogo/{pid}"
    assert correo_a[4].startswith(f"{config.FRONTEND_URL}/avisame/baja?token=")
    assert all(f.notificado for f in _filas(engine))


def test_otra_variante_no_avisa(client, auth, enviados):
    pid, vid = _producto(client, auth)
    otra = client.post(f"/admin/productos/{pid}/variantes", json={"nombre": "Citrino"}, headers=auth).json()["id"]
    _suscribir(client, vid)
    _comprar(client, auth, otra)
    assert enviados == []


def test_compra_sobre_variante_con_stock_no_avisa(client, auth, enviados, engine):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    dar_stock(client, auth, vid, 1)  # un ajuste no es compra: no avisa
    assert enviados == []
    _comprar(client, auth, vid)  # ya tenía stock: no es reingreso
    assert enviados == []
    assert _filas(engine)[0].notificado is False


def test_ajuste_no_dispara_aviso(client, auth, enviados):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    dar_stock(client, auth, vid, 3)
    assert enviados == []


# --- E6 ---
def test_un_solo_aviso_hasta_suscribirse_de_nuevo(client, auth, enviados, engine):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    _comprar(client, auth, vid, 2, "F001-1")
    assert len(enviados) == 1
    dar_stock(client, auth, vid, -2)  # vuelve a agotarse
    _comprar(client, auth, vid, 2, "F001-2")
    assert len(enviados) == 1  # no hay segundo aviso
    dar_stock(client, auth, vid, -2)
    assert _suscribir(client, vid).status_code == 201  # se suscribe de nuevo: se reactiva, no 409
    assert len(_filas(engine)) == 1 and _filas(engine)[0].notificado is False
    _comprar(client, auth, vid, 2, "F001-3")
    assert len(enviados) == 2


# --- E7 ---
def test_baja_elimina_y_no_se_reutiliza(client, auth, enviados, engine):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    _comprar(client, auth, vid)
    token = _token(enviados)
    r = client.post("/avisame/baja", json={"token": token})
    assert r.status_code == 200
    assert r.json() == {"producto": "Roll-on de cuarzo", "variante": "Amatista"}
    assert _filas(engine) == []
    assert client.post("/avisame/baja", json={"token": token}).status_code == 404


@pytest.mark.parametrize("token", ["basura", "a.b.c"])
def test_baja_token_invalido_404(client, token):
    assert client.post("/avisame/baja", json={"token": token}).status_code == 404


def test_baja_token_manipulado_o_de_otro_tipo_404(client, auth, enviados):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    _comprar(client, auth, vid)
    token = _token(enviados)
    assert client.post("/avisame/baja", json={"token": token[:-3] + "xyz"}).status_code == 404
    otro = jwt.encode({"sub": "1", "tipo": "restablecer", "exp": avisame._ahora() + timedelta(days=1), "marca": 1},
                      config.JWT_SECRET, algorithm="HS256")
    assert client.post("/avisame/baja", json={"token": otro}).status_code == 404


def test_baja_token_vencido_404(client, auth, enviados, monkeypatch):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    _comprar(client, auth, vid)
    token = _token(enviados)
    real = jwt.decode

    def tarde(*a, **k):
        k["leeway"] = -(avisame.BAJA_EXPIRE_DIAS + 1) * 86400
        return real(*a, **k)
    monkeypatch.setattr(avisame.jwt, "decode", tarde)
    assert client.post("/avisame/baja", json={"token": token}).status_code == 404


def test_enlace_viejo_no_borra_la_suscripcion_reactivada(client, auth, enviados, engine, monkeypatch):
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    _comprar(client, auth, vid, 2, "F001-1")
    viejo = _token(enviados)
    dar_stock(client, auth, vid, -2)
    ahora = avisame._ahora()
    monkeypatch.setattr(avisame, "_ahora", lambda: ahora + timedelta(minutes=5))
    assert _suscribir(client, vid).status_code == 201
    assert client.post("/avisame/baja", json={"token": viejo}).status_code == 404
    assert len(_filas(engine)) == 1


# --- Brevo ---
def test_falla_de_brevo_no_rompe_la_compra(client, auth, monkeypatch):
    def falla(*a):
        raise RuntimeError("Brevo caído")
    monkeypatch.setattr(correo, "enviar_aviso_reingreso", falla)
    _, vid = _producto(client, auth)
    _suscribir(client, vid)
    assert _comprar(client, auth, vid).status_code == 201
    assert client.get(f"/admin/variantes/{vid}/movimientos", headers=auth).json()[0]["saldo"] == 5


def test_brevo_rechaza_el_correo_no_lanza(monkeypatch, caplog):
    monkeypatch.setattr(config, "BREVO_API_KEY", "llave-de-prueba")

    def post(url, headers, json, timeout):
        return httpx.Response(401, text="no", request=httpx.Request("POST", url))
    monkeypatch.setattr(correo.httpx, "post", post)
    correo.enviar_aviso_reingreso("a@ejemplo.com", "P", "V", "http://x/catalogo/1", "http://x/avisame/baja?token=t")
    assert "Brevo rechazó" in caplog.text


def test_contenido_del_correo(monkeypatch):
    enviadas = []
    monkeypatch.setattr(config, "BREVO_API_KEY", "llave-de-prueba")
    monkeypatch.setattr(config, "CORREO_REMITENTE", "tienda@ejemplo.com")

    def post(url, headers, json, timeout):
        enviadas.append(json)
        return httpx.Response(201, json={}, request=httpx.Request("POST", url))
    monkeypatch.setattr(correo.httpx, "post", post)
    correo.enviar_aviso_reingreso("a@ejemplo.com", "Roll-on", "Amatista", "http://x/catalogo/1", "http://x/b?token=t")
    c = enviadas[0]
    assert c["to"] == [{"email": "a@ejemplo.com"}]
    assert "Roll-on · Amatista" in c["textContent"]
    assert "http://x/catalogo/1" in c["htmlContent"] and "http://x/b?token=t" in c["htmlContent"]


def test_sin_llave_no_llama_a_brevo(monkeypatch):
    def post(*a, **k):
        raise AssertionError("no debe llamar a Brevo")
    monkeypatch.setattr(correo.httpx, "post", post)
    correo.enviar_aviso_reingreso("a@ejemplo.com", "P", "V", "x", "y")
