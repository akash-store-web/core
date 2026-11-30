"""Endpoints públicos de envío para el checkout: sin login (la clienta compra como invitada)."""
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.envio import CostoEnvioOut, DistritoPublico, TarifaEnvioOut
from app.services import envios as servicio

router = APIRouter(prefix="/envio", tags=["envío (público)"])


@router.get("/distritos", response_model=list[DistritoPublico])
def listar_distritos(db: Session = Depends(get_db)):
    """Distritos para el selector del checkout, con su costo vigente o sin cobertura.
    No expone la dirección del punto de despacho (domicilio de la propietaria)."""
    return [
        DistritoPublico(id=d.id, nombre=d.nombre, con_cobertura=d.con_cobertura, costo_envio=servicio.costo_envio(d))
        for d in servicio.listar_distritos(db)
    ]


@router.get("/tarifas", response_model=list[TarifaEnvioOut])
def tarifas_de_envio(db: Session = Depends(get_db)):
    """Información de envíos (HU036 E2): distritos con cobertura agrupados por costo, de menor a mayor."""
    return servicio.listar_tarifas(db)


@router.get("/costo", response_model=CostoEnvioOut)
def costo_envio(distrito_id: int, subtotal: Decimal | None = Query(None, ge=0, le=Decimal("999999.99"),
                                                                   max_digits=9, decimal_places=2),
                db: Session = Depends(get_db)):
    """Con `subtotal` devuelve también `total` = subtotal + costo (el total lo calcula el servidor)."""
    distrito = servicio.obtener_distrito(db, distrito_id)
    costo = servicio.costo_envio(distrito)
    return CostoEnvioOut(
        distrito_id=distrito.id,
        distrito=distrito.nombre,
        con_cobertura=distrito.con_cobertura,
        costo_envio=costo,
        total=subtotal + costo if subtotal is not None and costo is not None else None,
    )
