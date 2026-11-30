"""HU038: indicadores del dashboard (mes en curso, hora de Lima).

Las ventas se calculan con services.ventas (HU019): no se duplica la regla de qué pedido cuenta."""
import calendar
from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.pedido import EstadoPedido, HistorialEstadoPedido, Pedido
from app.models.producto import Producto
from app.models.variante import Variante
from app.schemas.dashboard import (DashboardOut, SemanaVentas, StockBajo, TicketPromedio, VarianteStockBajo,
                                   VentasIndicador)
from app.schemas.ventas import ResumenMes
from app.services import ventas
from app.services.ventas import CENTIMOS, LIMA

# Stock bajo: variante activa con este número de existencias o menos (incluye las agotadas).
UMBRAL_STOCK_BAJO = 3
LIMITE_STOCK_BAJO = 20  # máximo de variantes que se listan; `total` cuenta todas
DIAS_SEMANA = 7


def _ticket(resumen: ResumenMes) -> Decimal:
    if not resumen.pedidos:
        return Decimal("0.00")
    return (resumen.total / resumen.pedidos).quantize(CENTIMOS)


def _variacion(actual: ResumenMes, anterior: ResumenMes) -> Decimal | None:
    if not anterior.total:
        return None
    return ((actual.total - anterior.total) / anterior.total * 100).quantize(CENTIMOS)


def _stock_bajo(db: Session) -> StockBajo:
    base = db.query(Variante).filter(Variante.activa.is_(True), Variante.existencias <= UMBRAL_STOCK_BAJO)
    filas = (
        base.join(Producto, Producto.id == Variante.producto_id)
        .with_entities(Variante.id, Producto.id, Producto.nombre, Variante.nombre, Variante.existencias)
        .order_by(Variante.existencias, Producto.nombre, Variante.id)
        .limit(LIMITE_STOCK_BAJO)
        .all()
    )
    return StockBajo(
        umbral=UMBRAL_STOCK_BAJO, total=base.count(), limite=LIMITE_STOCK_BAJO,
        variantes=[VarianteStockBajo(variante_id=v, producto_id=p, producto=pn, variante=vn, existencias=e)
                   for v, p, pn, vn, e in filas],
    )


def _ventas_por_semana(db: Session, anio: int, mes: int) -> list[SemanaVentas]:
    """Semanas de 7 días desde el día 1 (la última, más corta). Cada venta cuenta en la semana en que se confirmó."""
    inicio, fin = ventas._limites_utc(anio, mes)
    confirmados = (
        db.query(HistorialEstadoPedido.pedido_id, func.min(HistorialEstadoPedido.fecha).label("confirmado_en"))
        .filter(HistorialEstadoPedido.estado == EstadoPedido.CONFIRMADO)
        .group_by(HistorialEstadoPedido.pedido_id)
        .subquery()
    )
    filas = (
        db.query(confirmados.c.confirmado_en, Pedido.total)
        .join(confirmados, confirmados.c.pedido_id == Pedido.id)
        .filter(Pedido.estado.in_(ventas.ESTADOS_VENTA),
                confirmados.c.confirmado_en >= inicio, confirmados.c.confirmado_en < fin)
        .all()
    )
    dias_mes = calendar.monthrange(anio, mes)[1]
    n_semanas = -(-dias_mes // DIAS_SEMANA)
    pedidos = [0] * n_semanas
    totales = [Decimal(0)] * n_semanas
    for fecha, total in filas:
        fecha = fecha if fecha.tzinfo else fecha.replace(tzinfo=timezone.utc)
        semana = (fecha.astimezone(LIMA).day - 1) // DIAS_SEMANA
        pedidos[semana] += 1
        totales[semana] += Decimal(total)
    return [
        SemanaVentas(semana=i + 1, desde=date(anio, mes, i * DIAS_SEMANA + 1),
                     hasta=date(anio, mes, min((i + 1) * DIAS_SEMANA, dias_mes)),
                     pedidos=pedidos[i], total=totales[i].quantize(CENTIMOS))
        for i in range(n_semanas)
    ]


def indicadores(db: Session, ahora: datetime | None = None) -> DashboardOut:
    anio, mes = ventas.mes_lima(ahora or datetime.now(timezone.utc))
    actual = ventas._resumen(db, anio, mes)
    anterior = ventas._resumen(db, *ventas.mes_anterior(anio, mes))
    sin_ventas = actual.pedidos == 0
    return DashboardOut(
        anio=anio, mes=mes,
        ventas=VentasIndicador(actual=actual, mes_anterior=anterior, variacion_pct=_variacion(actual, anterior)),
        ticket_promedio=TicketPromedio(actual=_ticket(actual), mes_anterior=_ticket(anterior)),
        pedidos_pendientes=db.query(func.count(Pedido.id)).filter(Pedido.estado == EstadoPedido.PENDIENTE).scalar(),
        stock_bajo=_stock_bajo(db),
        ventas_por_semana=_ventas_por_semana(db, anio, mes),
        sin_ventas=sin_ventas,
        mensaje=f"No hubo ventas confirmadas en {ventas.nombre_mes(anio, mes)}" if sin_ventas else None,
    )
