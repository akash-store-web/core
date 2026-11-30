"""HU020: ranking de productos más vendidos (AKASH-220). Datos de clientas ficticios."""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.orm import Session

from app.models.pedido import EstadoPedido
from app.services.ventas import LIMA
from tests.fabricas import crear_pedido, dar_stock

URL = "/admin/ventas/ranking-productos"
ANILLO = {"categoria_id": 4, "nombre": "Anillo de plata 925 con piedra", "descripcion": "Anillo de plata 925.",
          "precio_base": "40.00"}
COLLAR = {"categoria_id": 4, "nombre": "Collar de cuarzo", "descripcion": "Collar de cuarzo rosa.",
          "precio_base": "30.00"}


def utc(*args):
    return datetime(*args, tzinfo=timezone.utc)


@pytest.fixture
def productos(client, auth):
    """Anillo (producto 1): variantes 1 Amatista y 2 Turmalina. Collar (producto 2): variante 3 (Cuarzo rosa)."""
    client.post("/admin/productos", json=ANILLO, headers=auth)
    client.put("/admin/productos/1/variantes/1", json={"nombre": "Amatista", "precio": "45.00"}, headers=auth)
    client.post("/admin/productos/1/variantes", json={"nombre": "Turmalina negra"}, headers=auth)
    client.post("/admin/productos", json=COLLAR, headers=auth)
    client.put("/admin/productos/2/variantes/3", json={"nombre": "Cuarzo rosa", "precio": "30.00"}, headers=auth)
    for variante in (1, 2, 3):
        dar_stock(client, auth, variante, 50)


@pytest.fixture
def historico(engine, productos):
    """Octubre 2026: anillo 5 u. (3 Amatista + 2 Turmalina, S/ 215) y collar 5 u. (S/ 150): empate en unidades.
    Pendiente, cancelado y confirmado en septiembre no cuentan."""
    with Session(engine) as db:
        crear_pedido(db, "P-0001", [(1, 3, "45.00"), (3, 2, "30.00")], estado=EstadoPedido.CONFIRMADO,
                     fecha=utc(2026, 10, 5, 15))
        crear_pedido(db, "P-0002", [(2, 2, "40.00"), (3, 3, "30.00")], estado=EstadoPedido.ENTREGADO,
                     fecha=utc(2026, 10, 10, 15))
        crear_pedido(db, "P-0003", [(1, 9, "45.00")], fecha=utc(2026, 10, 12, 15))  # pendiente
        crear_pedido(db, "P-0004", [(1, 9, "45.00")], estado=EstadoPedido.CANCELADO, fecha=utc(2026, 10, 13, 15))
        crear_pedido(db, "P-0005", [(1, 9, "45.00")], estado=EstadoPedido.ENVIADO, fecha=utc(2026, 9, 20, 15))


def _ranking(client, auth, desde=None, hasta=None):
    params = {k: v for k, v in {"desde": desde, "hasta": hasta}.items() if v is not None}
    return client.get(URL, params=params, headers=auth)


def hoy_lima():
    return datetime.now(timezone.utc).astimezone(LIMA).date()


def test_exige_token(client):
    assert client.get(URL, params={"desde": "2026-10-01", "hasta": "2026-10-31"}).status_code == 401


# --- Escenario 1: ranking por periodo, de más a menos unidades ---

def test_ranking_solo_cuenta_ventas_validas_y_desempata_por_monto(client, auth, historico):
    respuesta = _ranking(client, auth, "2026-10-01", "2026-10-31")
    assert respuesta.status_code == 200, respuesta.text
    datos = respuesta.json()
    assert (datos["desde"], datos["hasta"], datos["sin_ventas"], datos["mensaje"]) == ("2026-10-01", "2026-10-31",
                                                                                        False, None)
    # Empate a 5 unidades: el anillo (215.00) va antes que el collar (150.00).
    assert [(p["posicion"], p["nombre"], p["unidades"], p["monto"]) for p in datos["productos"]] == [
        (1, "Anillo de plata 925 con piedra", 5, "215.00"), (2, "Collar de cuarzo", 5, "150.00")]


def test_ordena_por_unidades_antes_que_por_monto(client, auth, productos, engine):
    with Session(engine) as db:
        crear_pedido(db, "P-0001", [(1, 1, "45.00"), (3, 4, "30.00")], estado=EstadoPedido.CONFIRMADO,
                     fecha=utc(2026, 10, 5, 15))
    lista = _ranking(client, auth, "2026-10-01", "2026-10-31").json()["productos"]
    assert [(p["nombre"], p["unidades"]) for p in lista] == [("Collar de cuarzo", 4),
                                                            ("Anillo de plata 925 con piedra", 1)]


def test_la_venta_cuenta_el_dia_de_confirmacion_en_hora_de_lima(client, auth, productos, engine):
    with Session(engine) as db:
        # Confirmado el 31-oct 22:00 en Lima (= 1-nov 03:00 UTC): cuenta el 31 de octubre, no el 1 de noviembre.
        crear_pedido(db, "P-0001", [(1, 2, "45.00")], estado=EstadoPedido.ENVIADO, fecha=utc(2026, 10, 31, 20),
                     confirmado_en=utc(2026, 11, 1, 3))
    assert len(_ranking(client, auth, "2026-10-31", "2026-10-31").json()["productos"]) == 1
    assert _ranking(client, auth, "2026-11-01", "2026-11-01").json()["sin_ventas"] is True


# --- Escenario 2: detalle por variante ---

def test_detalle_por_variante(client, auth, historico):
    anillo = _ranking(client, auth, "2026-10-01", "2026-10-31").json()["productos"][0]
    assert anillo["producto_id"] == 1
    assert anillo["variantes"] == [
        {"variante_id": 1, "nombre": "Amatista", "unidades": 3, "monto": "135.00"},
        {"variante_id": 2, "nombre": "Turmalina negra", "unidades": 2, "monto": "80.00"}]


# --- E3: periodo contradictorio ---

def test_inicio_posterior_al_fin(client, auth):
    respuesta = _ranking(client, auth, "2026-10-31", "2026-10-01")
    assert respuesta.status_code == 422
    assert respuesta.json()["detail"] == "La fecha de inicio no puede ser posterior a la de fin"


@pytest.mark.parametrize("params", [{}, {"desde": "2026-10-01"}, {"hasta": "2026-10-31"}])
def test_fechas_obligatorias(client, auth, params):
    respuesta = _ranking(client, auth, **params)
    assert respuesta.status_code == 422
    assert respuesta.json()["detail"] == "Indica la fecha de inicio y la de fin"


# --- E4: fuera de rango ---

def test_mas_de_12_meses_informa_el_rango_permitido(client, auth):
    respuesta = _ranking(client, auth, "2025-10-01", "2026-10-31")
    assert respuesta.status_code == 422
    assert respuesta.json()["detail"] == ("El periodo no puede superar 12 meses: con fin 2026-10-31, "
                                          "el inicio mínimo es 2025-11-01")


def test_exactamente_12_meses_vale(client, auth):
    assert _ranking(client, auth, "2025-11-01", "2026-10-31").status_code == 200


def test_fechas_futuras(client, auth):
    manana = hoy_lima() + timedelta(days=1)
    respuesta = _ranking(client, auth, "2026-10-01", manana.isoformat())
    assert respuesta.status_code == 422
    assert respuesta.json()["detail"].startswith("No se pueden consultar fechas futuras")
    assert _ranking(client, auth, hoy_lima().isoformat(), hoy_lima().isoformat()).status_code == 200


# --- E5: sin ventas ---

def test_periodo_sin_ventas(client, auth, historico):
    respuesta = _ranking(client, auth, "2026-08-01", "2026-08-31")
    assert respuesta.status_code == 200
    assert respuesta.json() == {"desde": "2026-08-01", "hasta": "2026-08-31", "sin_ventas": True, "productos": [],
                                "mensaje": "No hubo ventas confirmadas entre 2026-08-01 y 2026-08-31"}


# --- E6: anulados no cuentan (ni un confirmado que luego se canceló) ---

def test_los_anulados_no_cuentan(client, auth, productos, engine):
    with Session(engine) as db:
        crear_pedido(db, "P-0001", [(1, 4, "45.00")], estado=EstadoPedido.CANCELADO, fecha=utc(2026, 10, 5, 15))
        pedido = crear_pedido(db, "P-0002", [(3, 2, "30.00")], estado=EstadoPedido.CONFIRMADO,
                              fecha=utc(2026, 10, 6, 15))
        pedido.estado = EstadoPedido.CANCELADO
        db.commit()
    assert _ranking(client, auth, "2026-10-01", "2026-10-31").json()["sin_ventas"] is True
