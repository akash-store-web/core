import { API_URL } from './config.js';
import { ApiError } from './http.js';

// DEMO (AKASH-228 / HU022): true = datos de ejemplo, en memoria.
export const USAR_DATOS_DEMO = true;
// «Avísame» aún no tiene backend: queda oculto en la tienda salvo VITE_DEMO_AVISAME=true (apagado por defecto).
export const AVISAME_VISIBLE = import.meta.env.VITE_DEMO_AVISAME === 'true';

const esperar =(ms = 350) => new Promise((r) => setTimeout(r, ms));

const suscritos = new Set();

// Llamada pública (sin token): devuelve el JSON o lanza ApiError con el detalle del backend.
async function pedir(ruta, cuerpo) {
  let resp;
  try {
    resp = await fetch(`${API_URL}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor.', 0);
  }
  const datos = await resp.json().catch(() => null);
  if (!resp.ok) throw new ApiError(typeof datos?.detail === 'string' ? datos.detail : 'No se pudo completar la solicitud.', resp.status);
  return datos;
}

/*
  POST /avisame (público) body { variante_id, correo } → { ok: true }
  409 = ya registrada (E4), 422 = correo inválido (E3), 429 = máximo 5 al día.
  La baja: el enlace del correo abre /avisame/baja?token=... → POST /avisame/baja { token }.
*/
export async function suscribirAviso(varianteId, correo) {
  if (USAR_DATOS_DEMO) {
    await esperar();
    const clave = `${varianteId}|${correo.toLowerCase()}`;
    if (suscritos.has(clave)) throw new ApiError('Ya estás registrada para esta variante; no la duplicamos.', 409);
    suscritos.add(clave);
    return { ok: true };
  }
  return pedir('/avisame', { variante_id: varianteId, correo });
}

export async function darDeBajaAviso(token) {
  if (USAR_DATOS_DEMO) {
    await esperar();
    if (!token) throw new ApiError('El enlace de baja no es válido.', 404);
    return { ok: true };
  }
  return pedir('/avisame/baja', { token });
}
