"""HU021: clientas recurrentes en el panel."""
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.producto import PrecioOut


class ClientaListadoOut(BaseModel):
    telefono: str = Field(examples=["900000001"])  # identificador: teléfono normalizado (9 dígitos)
    nombre: str  # el del pedido más reciente
    pedidos: int  # pedidos confirmados, enviados o entregados
    monto_acumulado: PrecioOut  # suma de los totales (productos + envío) de esos pedidos
    recurrente: bool  # dos o más pedidos
    ultimo_pedido: datetime


class ClientasOut(BaseModel):
    sin_clientas: bool
    mensaje: str | None = Field(examples=["Aún no hay pedidos confirmados"])
    total_clientas: int
    total_recurrentes: int
    clientas: list[ClientaListadoOut]
