-- AKASH-226 (HU022): suscripciones al aviso de reingreso.
-- La tabla aviso_reingreso ya existe; esto completa lo que falta.
BEGIN;

ALTER TABLE public.aviso_reingreso
  ALTER COLUMN correo TYPE VARCHAR(254);

CREATE UNIQUE INDEX IF NOT EXISTS uq_aviso_reingreso_variante_correo
  ON public.aviso_reingreso (variante_id, lower(correo));

ALTER TABLE public.aviso_reingreso ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON public.aviso_reingreso FROM anon, authenticated;

COMMIT;