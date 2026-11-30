"""HU020: ranking de productos más vendidos.

Mismo criterio que HU019 (services/ventas.py): una venta cuenta en el día (hora de Lima) en que se confirmó
y solo si el pedido sigue confirmado, enviado o entregado. Orden: unidades y, en empate, monto vendido."""
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.pedido import DetallePedido, EstadoPedido, HistorialEstadoPedido, Pedido
from app.models.producto import Producto
from app.models.variante import Variante
from app.schemas.ranking import ProductoRanking, RankingOut, VarianteRanking
from app.services.ventas import CENTIMOS, ESTADOS_VENTA, LIMA


def _error(detalle: str):
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detalle)


def _validar(desde: date | None, hasta: date | None, hoy: date) -> None:
    if desde is None or hasta is None:
        raise _error("Indica la fecha de inicio y la de fin")
    if desde > hasta:
        raise _error("La fecha de inicio no puede ser posterior a la de fin")
    if hasta > hoy:
        raise _error(f"No se pueden consultar fechas futuras: la fecha de fin máxima es {hoy.isoformat()}")
    limite = _hace_un_anio(hasta)
    if desde < limite:
        raise _error(f"El periodo no puede superar 12 meses: con fin {hasta.isoformat()}, "
                     f"el inicio mínimo es {limite.isoformat()}")


def _hace_un_anio(fecha: date) -> date:
    """Primer día de un periodo de 12 meses que termina en `fecha` (incluida)."""
    try:
        return fecha.replace(year=fecha.year - 1) + timedelta(days=1)
    except ValueError:  # 29 de febrero
        return fecha.replace(year=fecha.year - 1, day=28) + timedelta(days=1)


def ranking_productos(db: Session, desde: date | None, hasta: date | None) -> RankingOut:
    hoy = datetime.now(timezone.utc).astimezone(LIMA).date()
    _validar(desde, hasta, hoy)
    inicio = datetime(desde.year, desde.month, desde.day, tzinfo=LIMA).astimezone(timezone.utc)
    fin_dia = hasta + timedelta(days=1)
    fin = datetime(fin_dia.year, fin_dia.month, fin_dia.day, tzinfo=LIMA).astimezone(timezone.utc)

    confirmados = (
        db.query(HistorialEstadoPedido.pedido_id, func.min(HistorialEstadoPedido.fecha).label("confirmado_en"))
        .filter(HistorialEstadoPedido.estado == EstadoPedido.CONFIRMADO)
        .group_by(HistorialEstadoPedido.pedido_id)
        .subquery()
    )
    filas = (
        db.query(Producto.id, Producto.nombre, Variante.id, Variante.nombre,
                 func.sum(DetallePedido.cantidad), func.sum(DetallePedido.cantidad * DetallePedido.precio_unitario))
        .select_from(DetallePedido)
        .join(Pedido, Pedido.id == DetallePedido.pedido_id)
        .join(confirmados, confirmados.c.pedido_id == Pedido.id)
        .join(Variante, Variante.id == DetallePedido.variante_id)
        .join(Producto, Producto.id == Variante.producto_id)
        .filter(Pedido.estado.in_(ESTADOS_VENTA), confirmados.c.confirmado_en >= inicio,
                confirmados.c.confirmado_en < fin)
        .group_by(Producto.id, Producto.nombre, Variante.id, Variante.nombre)
        .all()
    )

    por_producto: dict[int, dict] = {}
    for producto_id, producto, variante_id, variante, unidades, monto in filas:
        monto = Decimal(monto).quantize(CENTIMOS)
        p = por_producto.setdefault(producto_id, {"producto_id": producto_id, "nombre": producto, "unidades": 0,
                                                  "monto": Decimal(0), "variantes": []})
        p["unidades"] += int(unidades)
        p["monto"] += monto
        p["variantes"].append(VarianteRanking(variante_id=variante_id, nombre=variante, unidades=int(unidades),
                                              monto=monto))
    ordenados = sorted(por_producto.values(), key=lambda p: (-p["unidades"], -p["monto"], p["producto_id"]))
    productos = []
    for posicion, p in enumerate(ordenados, start=1):
        p["variantes"].sort(key=lambda v: (-v.unidades, -v.monto, v.variante_id))
        productos.append(ProductoRanking(posicion=posicion, **p))

    sin_ventas = not productos
    return RankingOut(
        desde=desde, hasta=hasta, sin_ventas=sin_ventas, productos=productos,
        mensaje=(f"No hubo ventas confirmadas entre {desde.isoformat()} y {hasta.isoformat()}"
                 if sin_ventas else None))
