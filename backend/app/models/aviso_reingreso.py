from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, func

from app.database import Base


class AvisoReingreso(Base):
    """HU022: suscripción de una clienta al aviso de reingreso de una variante agotada.
    Tabla creada en docs/sql/2026-12_sprint4_aviso_reingreso.sql (único por variante + correo sin distinguir mayúsculas)."""

    __tablename__ = "aviso_reingreso"
    id = Column(Integer, primary_key=True)
    variante_id = Column(Integer, ForeignKey("variante.id"), nullable=False)
    correo = Column(String(254), nullable=False)
    creado_en = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    notificado = Column(Boolean, nullable=False, default=False, server_default="false")


Index("uq_aviso_reingreso_variante_correo", AvisoReingreso.variante_id, func.lower(AvisoReingreso.correo), unique=True)
