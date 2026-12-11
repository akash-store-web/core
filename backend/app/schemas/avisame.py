from pydantic import BaseModel, EmailStr, Field


class AvisameIn(BaseModel):
    variante_id: int = Field(examples=[3])
    correo: EmailStr = Field(max_length=254, examples=["clienta@ejemplo.com"])


class BajaIn(BaseModel):
    token: str = Field(min_length=1, max_length=2000)


class AvisameOut(BaseModel):
    """Nombres para mostrar en la pantalla de confirmación."""
    producto: str
    variante: str
