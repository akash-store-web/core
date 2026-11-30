"""HU038: indicadores del dashboard (AKASH-235). Escenarios 1, E4 y E5, más la serie semanal (escenario 3).

Los cálculos con fechas fijas llaman al servicio con `ahora` (noviembre 2026); la ruta usa el mes actual."""
from datetime import datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy.orm import Session

from app.models.pedido import EstadoPedido
from app.services import dashboard
from app.services.dashboard import LIMITE_STOCK_BAJO, UMBRAL_STOCK_BAJO
from tests.fabricas import crear_pedido, dar_stock

URL = "/admin/dashboard"
AHORA = datetime(2026, 11, 30, 18, tzinfo=timezone.utc)
ANILLO = {"categoria_id": 4, "nombre": "Anillo de plata 925 con piedra",
          "descripcion": "Anillo de plata 925 con piedra natural facetada.", "precio_base": "40.00"}


def utc(*args):
    return datetime(*args, tzinfo=timezone.utc)


@pytest.fixture
def productos(client, auth):
    """Variante 1 Amatista (S/ 45) y 2 Turmalina negra (S/ 40), ambas con 10 unidades."""
    client.post("/admin/productos", json=ANILLO, headers=auth)
    client.put("/admin/productos/1/variantes/1", json={"nombre": "Amatista", "precio": "45.00"}, headers=auth)
    client.post("/admin/productos/1/variantes", json={"nombre": "Turmalina negra"}, headers=auth)
    dar_stock(client, auth, 1, 10)
    dar_stock(client, auth, 2, 10)


@pytest.fixture
def historico(engine, productos):
    """Octubre: P-0001 (90 + 10) y P-0002 (40 + 15) confirmados. Noviembre: P-0003 confirmado el 3 (90 + 10),
    P-0004 entregado el 10 (45 + 10), P-0005 confirmado el 30 (40 + 10), P-0006 cancelado, P-0007 y P-0008
    pendientes."""
    with Session(engine) as db:
        crear_pedido(db, "P-0001", [(1, 2, "45.00")], estado=EstadoPedido.CONFIRMADO, fecha=utc(2026, 10, 5, 15))
        crear_pedido(db, "P-0002", [(2, 1, "40.00")], estado=EstadoPedido.CONFIRMADO, fecha=utc(2026, 10, 20, 15),
                     costo_envio="15.00")
        crear_pedido(db, "P-0003", [(1, 2, "45.00")], estado=EstadoPedido.CONFIRMADO, fecha=utc(2026, 11, 3, 15))
        crear_pedido(db, "P-0004", [(1, 1, "45.00")], estado=EstadoPedido.ENTREGADO, fecha=utc(2026, 11, 10, 15))
        crear_pedido(db, "P-0005", [(2, 1, "40.00")], estado=EstadoPedido.CONFIRMADO, fecha=utc(2026, 11, 30, 15))
        crear_pedido(db, "P-0006", [(2, 1, "40.00")], estado=EstadoPedido.CANCELADO, fecha=utc(2026, 11, 12, 15))
        crear_pedido(db, "P-0007", [(2, 1, "40.00")], fecha=utc(2026, 11, 20, 15))
        crear_pedido(db, "P-0008", [(2, 1, "40.00")], fecha=utc(2026, 11, 25, 15))


def _calcular(engine, ahora=AHORA):
    with Session(engine) as db:
        return dashboard.indicadores(db, ahora).model_dump(mode="json")


# --- E5: acceso ---

def test_exige_token(client):
    assert client.get(URL).status_code == 401


def test_rechaza_token_invalido(client):
    assert client.get(URL, headers={"Authorization": "Bearer falso"}).status_code == 401


# --- Escenario 1: indicadores ---

def test_ventas_del_mes_frente_al_mes_anterior(engine, historico):
    ventas = _calcular(engine)["ventas"]
    assert ventas["actual"] == {"anio": 2026, "mes": 11, "pedidos": 3, "total_productos": "175.00",
                                "total_envio": "30.00", "total": "205.00"}
    assert ventas["mes_anterior"] == {"anio": 2026, "mes": 10, "pedidos": 2, "total_productos": "130.00",
                                      "total_envio": "25.00", "total": "155.00"}
    assert ventas["variacion_pct"] == "32.26"  # (205 - 155) / 155


def test_variacion_sin_ventas_el_mes_anterior(engine, historico):
    resultado = _calcular(engine, utc(2026, 10, 31, 18))
    assert resultado["ventas"]["actual"]["total"] == "155.00"
    assert resultado["ventas"]["variacion_pct"] is None  # septiembre sin ventas


def test_ticket_promedio(engine, historico):
    ticket = _calcular(engine)["ticket_promedio"]
    assert ticket == {"actual": "68.33", "mes_anterior": "77.50"}  # 205 / 3 y 155 / 2


def test_pedidos_pendientes_de_confirmar(engine, historico):
    assert _calcular(engine)["pedidos_pendientes"] == 2  # P-0007 y P-0008; cancelados y confirmados no


def test_pendientes_cuentan_de_cualquier_mes(engine, historico):
    assert _calcular(engine, utc(2026, 12, 5))["pedidos_pendientes"] == 2


def test_stock_bajo_incluye_el_umbral_y_excluye_lo_que_esta_arriba(client, auth, productos):
    client.post("/admin/productos/1/variantes", json={"nombre": "Cuarzo"}, headers=auth)        # variante 3
    client.post("/admin/productos/1/variantes", json={"nombre": "Ojo de tigre"}, headers=auth)  # variante 4
    dar_stock(client, auth, 3, UMBRAL_STOCK_BAJO)       # en el umbral: cuenta
    dar_stock(client, auth, 4, UMBRAL_STOCK_BAJO + 1)   # justo arriba: no cuenta
    stock = client.get(URL, headers=auth).json()["stock_bajo"]
    assert stock["umbral"] == UMBRAL_STOCK_BAJO
    assert stock["total"] == 1
    assert stock["variantes"] == [{"variante_id": 3, "producto_id": 1, "producto": ANILLO["nombre"],
                                   "variante": "Cuarzo", "existencias": UMBRAL_STOCK_BAJO}]


def test_stock_bajo_ordenado_de_menos_a_mas_y_con_agotadas(client, auth, productos):
    client.post("/admin/productos/1/variantes", json={"nombre": "Cuarzo"}, headers=auth)   # 3
    client.post("/admin/productos/1/variantes", json={"nombre": "Jaspe"}, headers=auth)    # 4
    dar_stock(client, auth, 3, 2)
    dar_stock(client, auth, 4, 1)
    stock = client.get(URL, headers=auth).json()["stock_bajo"]
    assert [(v["variante"], v["existencias"]) for v in stock["variantes"]] == [("Jaspe", 1), ("Cuarzo", 2)]


def test_stock_bajo_no_cuenta_variantes_retiradas(client, auth, engine, productos):
    from app.models.variante import Variante
    client.post("/admin/productos/1/variantes", json={"nombre": "Cuarzo"}, headers=auth)   # 3, en 0
    with Session(engine) as db:
        db.get(Variante, 3).activa = False
        db.commit()
    stock = client.get(URL, headers=auth).json()["stock_bajo"]
    assert stock["total"] == 0 and stock["variantes"] == []


def test_stock_bajo_corta_la_lista_pero_cuenta_todas(client, auth, productos):
    for i in range(LIMITE_STOCK_BAJO + 2):
        client.post("/admin/productos/1/variantes", json={"nombre": f"Piedra {i}"}, headers=auth)
    stock = client.get(URL, headers=auth).json()["stock_bajo"]
    assert stock["total"] == LIMITE_STOCK_BAJO + 2  # todas en 0
    assert len(stock["variantes"]) == stock["limite"] == LIMITE_STOCK_BAJO


# --- Escenario 3: ventas por semana ---

def test_ventas_por_semana_del_mes_en_curso(engine, historico):
    resultado = _calcular(engine)
    semanas = resultado["ventas_por_semana"]
    assert [s["semana"] for s in semanas] == [1, 2, 3, 4, 5]
    assert (semanas[0]["desde"], semanas[0]["hasta"]) == ("2026-11-01", "2026-11-07")
    assert (semanas[4]["desde"], semanas[4]["hasta"]) == ("2026-11-29", "2026-11-30")
    assert [(s["pedidos"], s["total"]) for s in semanas] == [
        (1, "100.00"), (1, "55.00"), (0, "0.00"), (0, "0.00"), (1, "50.00")]
    assert sum(Decimal(s["total"]) for s in semanas) == Decimal(resultado["ventas"]["actual"]["total"])


def test_semana_usa_hora_de_lima(engine, productos):
    """8-nov 03:00 UTC es todavía el 7 en Lima (semana 1); 8-nov 05:00 UTC ya es el 8 (semana 2)."""
    with Session(engine) as db:
        crear_pedido(db, "P-0001", [(1, 1, "45.00")], estado=EstadoPedido.CONFIRMADO, fecha=utc(2026, 11, 1),
                     confirmado_en=utc(2026, 11, 8, 3))
        crear_pedido(db, "P-0002", [(1, 1, "45.00")], estado=EstadoPedido.CONFIRMADO, fecha=utc(2026, 11, 1),
                     confirmado_en=utc(2026, 11, 8, 5))
    semanas = _calcular(engine)["ventas_por_semana"]
    assert [s["pedidos"] for s in semanas] == [1, 1, 0, 0, 0]


def test_febrero_tiene_cuatro_semanas(engine):
    assert len(_calcular(engine, utc(2027, 2, 10))["ventas_por_semana"]) == 4


# --- E4: sin datos ---

def test_sin_ventas_muestra_ceros_y_mensaje(client, auth):
    respuesta = client.get(URL, headers=auth)
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["sin_ventas"] is True
    assert cuerpo["mensaje"].startswith("No hubo ventas confirmadas en ")
    assert cuerpo["ventas"]["actual"]["total"] == "0.00"
    assert cuerpo["ventas"]["variacion_pct"] is None
    assert cuerpo["ticket_promedio"] == {"actual": "0.00", "mes_anterior": "0.00"}
    assert cuerpo["pedidos_pendientes"] == 0
    assert cuerpo["stock_bajo"]["total"] == 0 and cuerpo["stock_bajo"]["variantes"] == []
    assert all(s["pedidos"] == 0 and s["total"] == "0.00" for s in cuerpo["ventas_por_semana"])


def test_mes_sin_ventas_con_pendientes(engine, historico):
    resultado = _calcular(engine, utc(2026, 12, 15))  # diciembre: nada confirmado
    assert resultado["sin_ventas"] is True
    assert resultado["mensaje"] == "No hubo ventas confirmadas en diciembre de 2026"
    assert resultado["ticket_promedio"] == {"actual": "0.00", "mes_anterior": "68.33"}
    assert resultado["ventas"]["variacion_pct"] == "-100.00"
    assert resultado["pedidos_pendientes"] == 2


# --- Ruta: forma de la respuesta con el mes actual ---

def test_ruta_con_el_mes_actual(client, auth, engine, productos):
    with Session(engine) as db:
        crear_pedido(db, "P-0100", [(1, 2, "45.00")], estado=EstadoPedido.CONFIRMADO)
        crear_pedido(db, "P-0101", [(1, 1, "45.00")])
    respuesta = client.get(URL, headers=auth)
    assert respuesta.status_code == 200, respuesta.text
    cuerpo = respuesta.json()
    assert set(cuerpo) == {"anio", "mes", "ventas", "ticket_promedio", "pedidos_pendientes", "stock_bajo",
                           "ventas_por_semana", "sin_ventas", "mensaje"}
    assert cuerpo["sin_ventas"] is False and cuerpo["mensaje"] is None
    assert cuerpo["ventas"]["actual"]["pedidos"] == 1
    assert cuerpo["ticket_promedio"]["actual"] == "100.00"
    assert cuerpo["pedidos_pendientes"] == 1
    assert sum(s["pedidos"] for s in cuerpo["ventas_por_semana"]) == 1
