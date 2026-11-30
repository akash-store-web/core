"""HU020: ranking de productos más vendidos por periodo."""
from datetime import date

from pydantic import BaseModel, Field

from app.schemas.producto import PrecioOut


class VarianteRanking(BaseModel):
    variante_id: int
    nombre: str = Field(examples=["Amatista"])
    unidades: int
    monto: PrecioOut  # unidades x precio histórico del pedido


class ProductoRanking(BaseModel):
    posicion: int
    producto_id: int
    nombre: str = Field(examples=["Anillo de plata 925 con piedra"])
    unidades: int
    monto: PrecioOut
    variantes: list[VarianteRanking]  # de más a menos unidades


class RankingOut(BaseModel):
    desde: date
    hasta: date
    sin_ventas: bool
    mensaje: str | None = Field(examples=["No hubo ventas confirmadas entre 2026-10-01 y 2026-10-31"])
    productos: list[ProductoRanking]
