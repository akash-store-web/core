"""HU022: avisar a la clienta cuando reingresa (por una compra, HU033) una variante agotada.

Decisiones:
- E6 (un solo aviso): al avisar, la suscripción queda `notificado = true` y no vuelve a recibir correos.
  Si la clienta se suscribe otra vez, se reactiva (notificado = false, creado_en nuevo) en lugar de dar 409.
- Baja (E7): el enlace del correo lleva un JWT firmado con JWT_SECRET que identifica la suscripción;
  la baja BORRA la fila, así que el mismo enlace después da 404. Vence a los 90 días.
- Máximo 5 suscripciones por correo por día de Lima (UTC-5), contando también las reactivaciones.
"""
import logging
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app import config
from app.models.aviso_reingreso import AvisoReingreso
from app.models.producto import Producto
from app.models.variante import Variante
from app.schemas.avisame import AvisameOut
from app.services import correo as servicio_correo
from app.services.auth import ALGORITHM, _secreto

log = logging.getLogger("akash.avisame")

MAX_POR_DIA = 5
TIPO_BAJA = "baja_aviso"
BAJA_EXPIRE_DIAS = 90
LIMA = timezone(timedelta(hours=-5))


def _ahora() -> datetime:
    return datetime.now(timezone.utc)  # aparte para que las pruebas puedan mover el reloj


def _inicio_del_dia_lima() -> datetime:
    ahora_lima = _ahora().astimezone(LIMA)
    return ahora_lima.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)


def _marca(aviso: AvisoReingreso) -> int:
    """Segundos (UTC) de creado_en: un enlace emitido antes de reactivar la suscripción ya no sirve."""
    fecha = aviso.creado_en
    fecha = fecha.replace(tzinfo=timezone.utc) if fecha.tzinfo is None else fecha
    return int(fecha.timestamp())


def crear_token_baja(aviso: AvisoReingreso) -> str:
    expira = _ahora() + timedelta(days=BAJA_EXPIRE_DIAS)
    return jwt.encode({"sub": str(aviso.id), "exp": expira, "tipo": TIPO_BAJA, "marca": _marca(aviso)},
                      _secreto(), algorithm=ALGORITHM)


def _decodificar_baja(token: str) -> tuple[int, int] | None:
    try:
        datos = jwt.decode(token, _secreto(), algorithms=[ALGORITHM],
                           options={"require": ["exp", "sub", "tipo", "marca"]})
        if datos["tipo"] != TIPO_BAJA:
            return None
        return int(datos["sub"]), int(datos["marca"])
    except (jwt.InvalidTokenError, ValueError):
        return None


def _nombres(variante: Variante) -> AvisameOut:
    return AvisameOut(producto=variante.producto.nombre, variante=variante.nombre)


def suscribir(db: Session, variante_id: int, correo: str) -> AvisameOut:
    correo = correo.strip().lower()
    variante = (db.query(Variante).options(selectinload(Variante.producto))
                .filter(Variante.id == variante_id).first())
    if variante is None or not variante.producto.publicado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Esta opción ya no está en el catálogo")
    if variante.existencias > 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Esta opción tiene existencias; no necesita aviso")

    previo = (db.query(AvisoReingreso)
              .filter(AvisoReingreso.variante_id == variante_id, func.lower(AvisoReingreso.correo) == correo).first())
    if previo is not None and not previo.notificado:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya estás registrada para esta opción")

    hoy = db.query(func.count(AvisoReingreso.id)).filter(
        func.lower(AvisoReingreso.correo) == correo, AvisoReingreso.creado_en >= _inicio_del_dia_lima()).scalar()
    if hoy >= MAX_POR_DIA:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            f"Solo puedes pedir hasta {MAX_POR_DIA} avisos por día; inténtalo mañana")

    if previo is not None:  # ya fue avisada una vez: vuelve a quedar a la espera (E6)
        previo.notificado = False
        previo.creado_en = _ahora()
    else:
        db.add(AvisoReingreso(variante_id=variante_id, correo=correo, creado_en=_ahora()))
    try:
        db.commit()
    except IntegrityError:  # dos envíos simultáneos: el índice único frena el segundo
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya estás registrada para esta opción")
    return _nombres(variante)


def dar_de_baja(db: Session, token: str) -> AvisameOut:
    invalido = HTTPException(status.HTTP_404_NOT_FOUND, "El enlace no es válido o ya se usó")
    decodificado = _decodificar_baja(token)
    if decodificado is None:
        raise invalido
    aviso_id, marca = decodificado
    aviso = db.get(AvisoReingreso, aviso_id)
    if aviso is None or _marca(aviso) != marca:
        raise invalido
    variante = db.query(Variante).options(selectinload(Variante.producto)).filter(
        Variante.id == aviso.variante_id).one()
    salida = _nombres(variante)
    db.delete(aviso)
    db.commit()
    return salida


def preparar_avisos(db: Session, variante_ids: list[int]) -> list[dict]:
    """Escenario 2: marca como avisadas (y confirma) las suscripciones pendientes de esas variantes y devuelve
    lo necesario para enviar cada correo. Se llama DESPUÉS de confirmar la compra; nunca lanza excepciones."""
    try:
        if not variante_ids:
            return []
        filas = (db.query(AvisoReingreso, Variante).join(Variante, Variante.id == AvisoReingreso.variante_id)
                 .options(selectinload(Variante.producto))
                 .filter(AvisoReingreso.variante_id.in_(variante_ids), AvisoReingreso.notificado.is_(False),
                         Variante.existencias > 0).all())
        envios = []
        for aviso, variante in filas:
            aviso.notificado = True
            envios.append({
                "correo": aviso.correo, "producto": variante.producto.nombre, "variante": variante.nombre,
                "enlace_producto": f"{config.FRONTEND_URL}/catalogo/{variante.producto_id}",
                "enlace_baja": f"{config.FRONTEND_URL}/avisame/baja?token={crear_token_baja(aviso)}",
            })
        db.commit()
        return envios
    except Exception:
        db.rollback()
        log.exception("No se pudieron preparar los avisos de reingreso")
        return []


def enviar_avisos(envios: list[dict]) -> None:
    """Tarea en segundo plano: un fallo de Brevo solo se registra, nunca afecta a la compra."""
    for e in envios:
        try:
            servicio_correo.enviar_aviso_reingreso(e["correo"], e["producto"], e["variante"],
                                                   e["enlace_producto"], e["enlace_baja"])
        except Exception:
            log.exception("Falló el aviso de reingreso a %s", e["correo"])
