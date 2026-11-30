"""HU036 (AKASH-210 / AKASH-215): cobertura y costo de envío por distrito. Escenarios 1, 2 y E4 a E7."""
import pytest
from sqlalchemy.orm import Session

from app.models.zona_envio import ZonaEnvio
from tests.test_pedido_whatsapp import URL, _pedido, tienda  # noqa: F401  (fixture con Miraflores S/ 10 y Chosica sin zona)


def _zona(client, auth, nombre, costo, activa=True):
    r = client.post("/admin/zonas-envio", json={"nombre": nombre, "costo": costo, "activa": activa}, headers=auth)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _distrito(client, auth, nombre, zona_id=None):
    r = client.post("/admin/distritos", json={"nombre": nombre, "zona_envio_id": zona_id}, headers=auth)
    assert r.status_code == 201, r.text
    return r.json()["id"]


# --- Escenario 1: costo y total con envío ---

def test_costo_con_subtotal_devuelve_el_total(client, auth):
    d = _distrito(client, auth, "La Molina", _zona(client, auth, "Zona 8", "8.00"))
    r = client.get("/envio/costo", params={"distrito_id": d, "subtotal": "17.00"}).json()
    assert (r["costo_envio"], r["total"]) == ("8.00", "25.00")
    assert client.get("/envio/costo", params={"distrito_id": d}).json()["total"] is None


def test_subtotal_invalido_o_sin_cobertura_no_da_total(client, auth):
    d = _distrito(client, auth, "La Molina", _zona(client, auth, "Zona 8", "8.00"))
    sin = _distrito(client, auth, "Ancón")
    assert client.get("/envio/costo", params={"distrito_id": d, "subtotal": "-1"}).status_code == 422
    assert client.get("/envio/costo", params={"distrito_id": d, "subtotal": "1.555"}).status_code == 422
    r = client.get("/envio/costo", params={"distrito_id": sin, "subtotal": "17.00"}).json()
    assert (r["con_cobertura"], r["costo_envio"], r["total"]) == (False, None, None)


# --- Escenario 2: tarifas visibles ---

def test_tarifas_agrupadas_por_costo_solo_con_cobertura(client, auth):
    z14 = _zona(client, auth, "Zona 14", "14.00")
    z8 = _zona(client, auth, "Zona 8", "8.00")
    z10 = _zona(client, auth, "Zona 10", "10.00")
    inactiva = _zona(client, auth, "Zona inactiva", "20.00", activa=False)
    vacia = _zona(client, auth, "Zona vacía", "30.00")  # noqa: F841 (sin distritos: no aparece)
    _distrito(client, auth, "Callao", z14)
    _distrito(client, auth, "La Molina", z8)
    _distrito(client, auth, "Surco", z10)
    _distrito(client, auth, "Ate", z10)
    _distrito(client, auth, "Rímac", inactiva)
    _distrito(client, auth, "Ancón")
    r = client.get("/envio/tarifas")  # público: sin token
    assert r.status_code == 200
    assert r.json() == [
        {"costo": "8.00", "distritos": [{"id": 2, "nombre": "La Molina"}]},
        {"costo": "10.00", "distritos": [{"id": 4, "nombre": "Ate"}, {"id": 3, "nombre": "Surco"}]},
        {"costo": "14.00", "distritos": [{"id": 1, "nombre": "Callao"}]},
    ]


def test_tarifas_vacias_sin_cobertura(client):
    assert client.get("/envio/tarifas").json() == []


# --- E4: distrito sin cobertura ---

def test_e4_sin_cobertura_sugiere_coordinar_por_whatsapp(client, tienda):  # noqa: F811
    r = client.post(URL, json=_pedido(distrito_id=2))
    assert r.status_code == 422
    assert "WhatsApp" in r.json()["detail"] and "cobertura" in r.json()["detail"]


# --- E5: siempre se cobra envío ---

@pytest.mark.parametrize("costo", ["0", "0.00", "-5.00"])
def test_e5_costo_cero_o_negativo_se_rechaza(client, auth, costo):
    assert client.post("/admin/zonas-envio", json={"nombre": "Gratis", "costo": costo}, headers=auth).status_code == 422
    zona = _zona(client, auth, "Lima", "10.00")
    assert client.put(f"/admin/zonas-envio/{zona}", json={"nombre": "Lima", "costo": costo}, headers=auth).status_code == 422
    assert client.get("/admin/zonas-envio", headers=auth).json()[0]["costo"] == "10.00"


def test_e5_costo_minimo_0_01_y_el_pedido_siempre_suma_envio(client, auth, tienda):  # noqa: F811
    client.put("/admin/zonas-envio/1", json={"nombre": "Lima", "costo": "0.01"}, headers=auth)
    pedido = client.post(URL, json=_pedido()).json()
    assert (pedido["costo_envio"], pedido["total"]) == ("0.01", "130.01")


def test_e5_zona_antigua_con_costo_cero_no_es_envio_gratis(client, auth, engine, tienda):  # noqa: F811
    with Session(engine) as db:
        db.get(ZonaEnvio, 1).costo = 0
        db.commit()
    r = client.get("/envio/costo", params={"distrito_id": 1, "subtotal": "10.00"}).json()
    assert (r["con_cobertura"], r["costo_envio"], r["total"]) == (False, None, None)
    assert client.get("/envio/tarifas").json() == []
    assert client.post(URL, json=_pedido()).status_code == 422


# --- E6: costo manipulado ---

def test_e6_el_servidor_usa_su_tarifa(client, tienda):  # noqa: F811
    datos = _pedido(costo_envio="0.01", total="1.00", subtotal="1.00", tarifa="0.00")
    pedido = client.post(URL, json=datos).json()
    assert (pedido["costo_envio"], pedido["total"]) == ("10.00", "140.00")


# --- E7: tarifa editable ---

def test_e7_cambiar_costo_se_usa_de_inmediato(client, auth, tienda):  # noqa: F811
    client.put("/admin/zonas-envio/1", json={"nombre": "Lima", "costo": "12.50"}, headers=auth)
    assert client.get("/envio/costo", params={"distrito_id": 1}).json()["costo_envio"] == "12.50"
    assert client.get("/envio/tarifas").json()[0]["costo"] == "12.50"
    pedido = client.post(URL, json=_pedido()).json()
    assert (pedido["costo_envio"], pedido["total"]) == ("12.50", "142.50")


def test_e7_cambiar_el_distrito_de_zona_se_usa_de_inmediato(client, auth, tienda):  # noqa: F811
    nueva = _zona(client, auth, "Callao", "14.00")
    r = client.put("/admin/distritos/1", json={"nombre": "Miraflores", "zona_envio_id": nueva}, headers=auth)
    assert r.status_code == 200
    assert client.get("/envio/costo", params={"distrito_id": 1}).json()["costo_envio"] == "14.00"
    pedido = client.post(URL, json=_pedido()).json()
    assert (pedido["costo_envio"], pedido["total"]) == ("14.00", "144.00")
    # Y dar cobertura a un distrito sin ella lo habilita en el pedido nuevo
    client.put("/admin/distritos/2", json={"nombre": "Chosica", "zona_envio_id": nueva}, headers=auth)
    assert client.post(URL, json=_pedido(distrito_id=2, celular="922222222")).status_code == 201
