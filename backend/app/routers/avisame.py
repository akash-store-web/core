"""HU022: «Avísame cuando vuelva» (público, sin login)."""
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.avisame import AvisameIn, AvisameOut, BajaIn
from app.services import avisame as servicio

router = APIRouter(prefix="/avisame", tags=["avísame (público)"])


@router.post("", response_model=AvisameOut, status_code=status.HTTP_201_CREATED)
def suscribirse(datos: AvisameIn, db: Session = Depends(get_db)):
    """404 variante inexistente o de producto no publicado · 400 si tiene existencias (E5) ·
    409 ya registrada (E4) · 422 correo inválido (E3) · 429 más de 5 suscripciones del correo hoy (día de Lima)."""
    return servicio.suscribir(db, datos.variante_id, datos.correo)


@router.post("/baja", response_model=AvisameOut)
def darse_de_baja(datos: BajaIn, db: Session = Depends(get_db)):
    """E7: elimina la suscripción del enlace del correo. 404 si el enlace es inválido, venció o ya se usó."""
    return servicio.dar_de_baja(db, datos.token)
