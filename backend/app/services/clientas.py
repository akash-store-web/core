"""HU021: clientas agrupadas por teléfono normalizado.

Cada pedido crea su propio registro `cliente`, así que «una clienta» es el conjunto de pedidos con el mismo
teléfono normalizado (solo dígitos, sin el prefijo 51). Solo cuentan los pedidos confirmados, enviados o
entregados; recurrente = 2 o más de ellos."""
import re
from decimal import Decimal

from sqlalchemy.orm import Session, joinedload

from app.models.pedido import EstadoPedido, Pedido
from app.schemas.clientas import ClientaListadoOut, ClientasOut

ESTADOS_CUENTAN = (EstadoPedido.CONFIRMADO, EstadoPedido.ENVIADO, EstadoPedido.ENTREGADO)
MINIMO_RECURRENTE = 2
CENTIMOS = Decimal("0.01")


def normalizar_telefono(telefono: str) -> str:
    """Solo dígitos; si quedan más de 9 y empiezan con 51 (código de Perú), se quita el prefijo."""
    digitos = re.sub(r"\D", "", telefono or "")
    if len(digitos) > 9 and digitos.startswith("51"):
        digitos = digitos[2:]
    return digitos


def listar_clientas(db: Session) -> ClientasOut:
    pedidos = (db.query(Pedido).options(joinedload(Pedido.cliente))
               .filter(Pedido.estado.in_(ESTADOS_CUENTAN)).order_by(Pedido.fecha).all())
    grupos: dict[str, list[Pedido]] = {}
    for pedido in pedidos:
        grupos.setdefault(normalizar_telefono(pedido.cliente.telefono), []).append(pedido)

    clientas = []
    for telefono, lista in grupos.items():
        ultimo = lista[-1]  # ordenados por fecha: el nombre y la fecha son los del más reciente
        clientas.append(ClientaListadoOut(
            telefono=telefono, nombre=" ".join(ultimo.cliente.nombre.split()), pedidos=len(lista),
            monto_acumulado=sum((p.total for p in lista), Decimal(0)).quantize(CENTIMOS),
            recurrente=len(lista) >= MINIMO_RECURRENTE, ultimo_pedido=ultimo.fecha))
    clientas.sort(key=lambda c: (-c.pedidos, -c.monto_acumulado, c.telefono))
    return ClientasOut(
        sin_clientas=not clientas, mensaje=None if clientas else "Aún no hay pedidos confirmados",
        total_clientas=len(clientas), total_recurrentes=sum(c.recurrente for c in clientas), clientas=clientas)
