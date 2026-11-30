from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin
from app.schemas.ranking import RankingOut
from app.services import ranking as servicio

router = APIRouter(prefix="/admin/ventas", tags=["admin: ventas"], dependencies=[Depends(get_current_admin)])


@router.get("/ranking-productos", response_model=RankingOut)
def ranking_productos(desde: date | None = None, hasta: date | None = None, db: Session = Depends(get_db)):
    """Productos más vendidos del periodo (HU020), por unidades y, en empate, por monto, con detalle por variante.
    Fechas inclusivas en hora de Lima (AAAA-MM-DD), máximo 12 meses, sin futuras."""
    return servicio.ranking_productos(db, desde, hasta)
