from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin
from app.schemas.dashboard import DashboardOut
from app.services import dashboard as servicio

router = APIRouter(prefix="/admin/dashboard", tags=["admin: dashboard"], dependencies=[Depends(get_current_admin)])


@router.get("", response_model=DashboardOut)
def indicadores(db: Session = Depends(get_db)):
    """Indicadores del dashboard (HU038): ventas del mes vs mes anterior, ticket promedio, pedidos pendientes,
    variantes con stock bajo y ventas por semana. Mes en curso, hora de Lima."""
    return servicio.indicadores(db)
