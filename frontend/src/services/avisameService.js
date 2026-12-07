import { USE_MOCK } from './config.js';
import { ApiError } from './http.js';
import { pedirPublico } from './catalogoService.js';

// «Avísame» (HU022): la clienta deja su correo en una variante agotada y se le avisa una sola vez
// cuando vuelve a haber stock (lo dispara el backend al registrar una compra, HU033).
//
// Se muestra en modo simulado, o en el real cuando el backend ya tenga los endpoints:
// VITE_AVISAME=true (en .env.local y en Vercel). Mientras no exista el backend queda oculto,
// para que nadie vea un formulario que responde 404.
export const AVISAME_VISIBLE =
  USE_MOCK || import.meta.env.VITE_AVISAME === 'true' || import.meta.env.VITE_DEMO_AVISAME === 'true';

export const CORREO_MAXIMO = 254;

// Validación de respaldo (E3). El backend vuelve a validar: el navegador no es confiable.
// Devuelve el texto del error o null si el correo sirve.
export function validarCorreo(texto) {
  const correo = String(texto ?? '').trim();
  if (correo === '') return 'Escribe tu correo para avisarte.';
  if (correo.length > CORREO_MAXIMO) return `El correo no puede tener más de ${CORREO_MAXIMO} caracteres.`;
  // Algo@algo.algo, sin espacios, con un solo @ y sin puntos al inicio o al final del dominio.
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(correo)) return 'Revisa el correo: debe tener la forma nombre@correo.com.';
  return null;
}

/*
  Contrato acordado con backend (propuesta para Raúl):
  POST /avisame         { variante_id, correo } → 201 { producto, variante }
     409 ya registrada (E4) · 400 la variante tiene existencias (E5) · 404 variante no existe
     422 correo inválido (E3) · 429 más de 5 suscripciones del correo hoy
  POST /avisame/baja    { token } → 200 { producto, variante } · 404 enlace inválido o ya usado (E7)
*/

// Resultado de suscribir, ya traducido para la pantalla:
// { tipo: 'ok' | 'repetida' | 'disponible' | 'limite' | 'error', texto }
export async function suscribirAviso({ varianteId, correo, signal }) {
  const limpio = correo.trim();
  try {
    if (USE_MOCK) await suscribirMock(varianteId, limpio);
    else await pedirPublico('/avisame', { method: 'POST', body: { variante_id: varianteId, correo: limpio }, signal });
    return { tipo: 'ok' };
  } catch (error) {
    if (signal?.aborted) throw error;
    switch (error instanceof ApiError ? error.status : 0) {
      case 409: return { tipo: 'repetida' };
      case 400: return { tipo: 'disponible' };
      case 429: return { tipo: 'limite' };
      case 422: return { tipo: 'error', texto: 'El correo no es válido. Revísalo e inténtalo de nuevo.' };
      case 404: return { tipo: 'error', texto: 'Esta opción ya no está en el catálogo.' };
      case 0: return { tipo: 'error', texto: 'No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.' };
      default:
        console.error('Avísame:', error);
        return { tipo: 'error', texto: 'No pudimos registrar tu correo. Inténtalo de nuevo en unos minutos.' };
    }
  }
}

// { tipo: 'ok' | 'invalido' | 'error', producto?, variante? }
export async function darDeBajaAviso(token) {
  try {
    const datos = USE_MOCK ? await bajaMock(token) : await pedirPublico('/avisame/baja', { method: 'POST', body: { token } });
    return { tipo: 'ok', producto: datos?.producto ?? null, variante: datos?.variante ?? null };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 410 || error.status === 422)) {
      return { tipo: 'invalido' };
    }
    console.error('Baja de Avísame:', error);
    return { tipo: 'error' };
  }
}

/* ------------------------------------------------------------------ */
/*  Modo simulado (VITE_USE_MOCK=true): imita las respuestas del backend */
/* ------------------------------------------------------------------ */

const suscripcionesMock = []; // { varianteId, correo }
const esperar = (ms = 500) => new Promise((r) => setTimeout(r, ms));

async function suscribirMock(varianteId, correo) {
  await esperar();
  const clave = correo.toLowerCase();
  if (clave.startsWith('sinred@')) throw new ApiError('Sin conexión (simulado).', 0);
  if (clave.startsWith('limite@')) throw new ApiError('Límite diario (simulado).', 429);
  if (suscripcionesMock.some((s) => s.varianteId === varianteId && s.correo === clave)) {
    throw new ApiError('Ya registrada.', 409);
  }
  if (suscripcionesMock.filter((s) => s.correo === clave).length >= 5) throw new ApiError('Límite diario.', 429);
  suscripcionesMock.push({ varianteId, correo: clave });
}

async function bajaMock(token) {
  await esperar();
  if (token === 'caido') throw new ApiError('Error del servidor (simulado).', 503);
  if (token === 'usado' || token.length < 8) throw new ApiError('Enlace inválido.', 404);
  return { producto: 'Anillo de plata 925 con piedra', variante: 'Cuarzo rosa' };
}
