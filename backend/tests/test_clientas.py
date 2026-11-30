"""HU021: reconocer a las clientas recurrentes (AKASH-223).

Una clienta es el conjunto de pedidos con el mismo teléfono normalizado. Los datos son ficticios."""
from sqlalchemy.orm import Session

from app.models.pedido import EstadoPedido
from app.services.clientas import normalizar_telefono
from tests.fabricas import crear_pedido, dar_stock

URL = "/admin/clientas"
ANILLO = {"categoria_id": 4, "nombre": "Anillo de plata 925 con piedra",
          "descripcion": "Anillo de plata 925 con piedra natural facetada.", "precio_base": "40.00"}


def _preparar(client, auth):
    client.post("/admin/productos", json=ANILLO, headers=auth)
    dar_stock(client, auth, 1, 10)


def _pedido(engine, numero, telefono, estado=EstadoPedido.CONFIRMADO, nombre="Clienta de Prueba", precio="50.00"):
    with Session(engine) as db:
        crear_pedido(db, numero, [(1, 1, precio)], estado=estado, telefono=telefono, nombre=nombre,
                     costo_envio="10.00")


def test_escenario1_listado_con_pedidos_y_monto(client, auth, engine):
    _preparar(client, auth)
    _pedido(engine, "P-0001", "900000001", precio="50.00")
    _pedido(engine, "P-0002", "900000001", estado=EstadoPedido.ENTREGADO, precio="30.00")
    _pedido(engine, "P-0003", "900000002", estado=EstadoPedido.ENVIADO, precio="20.00")
    cuerpo = client.get(URL, headers=auth).json()
    assert cuerpo["sin_clientas"] is False and cuerpo["mensaje"] is None
    assert cuerpo["total_clientas"] == 2 and cuerpo["total_recurrentes"] == 1
    primera, segunda = cuerpo["clientas"]
    assert (primera["telefono"], primera["pedidos"], primera["monto_acumulado"]) == ("900000001", 2, "100.00")
    assert (segunda["telefono"], segunda["pedidos"], segunda["monto_acumulado"]) == ("900000002", 1, "30.00")


def test_escenario2_dos_pedidos_es_recurrente_uno_no(client, auth, engine):
    _preparar(client, auth)
    _pedido(engine, "P-0001", "900000001")
    _pedido(engine, "P-0002", "900000001", estado=EstadoPedido.ENVIADO)
    _pedido(engine, "P-0003", "900000002")
    clientas = {c["telefono"]: c for c in client.get(URL, headers=auth).json()["clientas"]}
    assert clientas["900000001"]["recurrente"] is True
    assert clientas["900000002"]["recurrente"] is False


def test_e3_mismo_telefono_escrito_distinto_es_una_sola_clienta(client, auth, engine):
    _preparar(client, auth)
    _pedido(engine, "P-0001", "900 000 001", nombre="  ana   PÉREZ ")
    _pedido(engine, "P-0002", "+51 900-000-001", nombre="Ana Pérez")
    _pedido(engine, "P-0003", "51900000001", nombre="ANA PÉREZ")
    cuerpo = client.get(URL, headers=auth).json()
    assert cuerpo["total_clientas"] == 1
    clienta = cuerpo["clientas"][0]
    assert clienta["telefono"] == "900000001" and clienta["pedidos"] == 3 and clienta["recurrente"] is True
    assert clienta["nombre"] == "ANA PÉREZ"  # el del pedido más reciente


def test_e3_normalizar_telefono():
    assert normalizar_telefono("+51 900 000 001") == "900000001"
    assert normalizar_telefono("900-000-001") == "900000001"
    assert normalizar_telefono("519000000") == "519000000"  # 9 dígitos: el 51 es parte del número


def test_e4_pedido_anulado_o_pendiente_no_cuenta(client, auth, engine):
    _preparar(client, auth)
    _pedido(engine, "P-0001", "900000001", precio="50.00")
    _pedido(engine, "P-0002", "900000001", estado=EstadoPedido.CANCELADO, precio="99.00")
    _pedido(engine, "P-0003", "900000001", estado=EstadoPedido.PENDIENTE, precio="99.00")
    cuerpo = client.get(URL, headers=auth).json()
    clienta = cuerpo["clientas"][0]
    assert clienta["pedidos"] == 1 and clienta["monto_acumulado"] == "60.00" and clienta["recurrente"] is False
    assert cuerpo["total_recurrentes"] == 0


def test_e5_sin_pedidos_confirmados_muestra_mensaje(client, auth, engine):
    _preparar(client, auth)
    assert client.get(URL, headers=auth).json() == {
        "sin_clientas": True, "mensaje": "Aún no hay pedidos confirmados", "total_clientas": 0,
        "total_recurrentes": 0, "clientas": []}
    _pedido(engine, "P-0001", "900000001", estado=EstadoPedido.CANCELADO)
    _pedido(engine, "P-0002", "900000002", estado=EstadoPedido.PENDIENTE)
    assert client.get(URL, headers=auth).json()["sin_clientas"] is True


def test_e6_solo_la_propietaria_autenticada(client):
    assert client.get(URL).status_code == 401
    assert client.get(URL, headers={"Authorization": "Bearer invalido"}).status_code == 401
