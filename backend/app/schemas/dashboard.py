"""HU038: indicadores del dashboard de la propietaria."""
from datetime import date

from pydantic import BaseModel, Field

from app.schemas.producto import PrecioOut
from app.schemas.ventas import ResumenMes


class VentasIndicador(BaseModel):
    actual: ResumenMes
    mes_anterior: ResumenMes
    # (total actual - total anterior) / total anterior, en %. None si el mes anterior no tuvo ventas.
    variacion_pct: PrecioOut | None = Field(examples=["25.50"])


class TicketPromedio(BaseModel):
    actual: PrecioOut  # total (productos + envío) / pedidos del mes; "0.00" sin ventas
    mes_anterior: PrecioOut


class VarianteStockBajo(BaseModel):
    variante_id: int
    producto_id: int
    producto: str
    variante: str
    existencias: int


class StockBajo(BaseModel):
    umbral: int  # una variante activa con existencias <= umbral cuenta como stock bajo
    total: int  # cuántas hay (la lista se corta en `limite`)
    limite: int
    variantes: list[VarianteStockBajo]  # de menos a más existencias


class SemanaVentas(BaseModel):
    semana: int  # 1 = días 1 a 7, 2 = días 8 a 14, ...
    desde: date
    hasta: date
    pedidos: int
    total: PrecioOut


class DashboardOut(BaseModel):
    anio: int
    mes: int
    ventas: VentasIndicador
    ticket_promedio: TicketPromedio
    pedidos_pendientes: int  # pedidos en estado «pendiente» hoy (sin importar el mes)
    stock_bajo: StockBajo
    ventas_por_semana: list[SemanaVentas]  # semanas del mes en curso (hora de Lima)
    sin_ventas: bool
    mensaje: str | None = Field(examples=["No hubo ventas confirmadas en noviembre de 2026"])
