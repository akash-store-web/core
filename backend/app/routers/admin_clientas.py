from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin
from app.schemas.clientas import ClientasOut
from app.services import clientas as servicio

router = APIRouter(prefix="/admin/clientas", tags=["admin: clientas"], dependencies=[Depends(get_current_admin)])


@router.get("", response_model=ClientasOut)
def listar_clientas(db: Session = Depends(get_db)):
    """Clientas agrupadas por teléfono normalizado (HU021), con pedidos, monto acumulado y marca de recurrente.
    Solo cuentan pedidos confirmados, enviados o entregados."""
    return servicio.listar_clientas(db)
