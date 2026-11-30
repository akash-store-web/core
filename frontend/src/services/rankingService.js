import { ApiError, apiFetch } from './http.js';

// DEMO (AKASH-221 / HU020): true = datos de ejemplo.
export const USAR_DATOS_DEMO = true;
const esperar = (ms = 300) => new Promise((r) => setTimeout(r, ms));

/*
  Forma esperada de GET /admin/ranking-productos?desde=AAAA-MM-DD&hasta=AAAA-MM-DD:
  {
    desde, hasta, sin_ventas: false, mensaje: null,
    productos: [{ producto_id, nombre, unidades, monto: "540.00",
                  variantes: [{ variante_id, nombre, unidades }] }]
  }
  Orden: unidades desc, desempate por monto. 422 para periodo inválido (E3, E4).
*/
const BASE = [
  { producto_id: 1, nombre: 'Pulsera de cuarzo', unidades: 42, monto: '1260.00', variantes: [
    { variante_id: 11, nombre: 'Cuarzo rosa', unidades: 20 },
    { variante_id: 12, nombre: 'Amatista', unidades: 15 },
    { variante_id: 13, nombre: 'Ojo de tigre', unidades: 7 } ] },
  { producto_id: 2, nombre: 'Incienso de sándalo', unidades: 35, monto: '420.00', variantes: [
    { variante_id: 21, nombre: 'Sándalo', unidades: 35 } ] },
  { producto_id: 3, nombre: 'Roll on de aromaterapia', unidades: 35, monto: '525.00', variantes: [
    { variante_id: 31, nombre: 'Lavanda', unidades: 18 },
    { variante_id: 32, nombre: 'Eucalipto', unidades: 17 } ] },
  { producto_id: 4, nombre: 'Anillo de plata', unidades: 18, monto: '1080.00', variantes: [
    { variante_id: 41, nombre: 'Luna', unidades: 11 },
    { variante_id: 42, nombre: 'Turquesa', unidades: 7 } ] },
  { producto_id: 5, nombre: 'Vela de soja', unidades: 12, monto: '360.00', variantes: [
    { variante_id: 51, nombre: 'Vainilla', unidades: 12 } ] },
];

export async function obtenerRanking(desde, hasta) {
  if (USAR_DATOS_DEMO) {
    await esperar();
    const hoy = new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD en hora local
    if (!desde || !hasta) throw new ApiError('Elige las fechas de inicio y fin.', 422);
    if (desde > hasta) throw new ApiError('La fecha de inicio no puede ser posterior a la de fin. Corrígelo.', 422);
    if (hasta > hoy) throw new ApiError('No se permiten fechas futuras. Rango permitido: hasta hoy.', 422);
    const limite = new Date(`${hasta}T00:00:00`);
    limite.setFullYear(limite.getFullYear() - 1);
    if (new Date(`${desde}T00:00:00`) < limite) {
      throw new ApiError('El periodo máximo es de 12 meses. Rango permitido: el último año.', 422);
    }
    // Demo: periodos que terminan antes de septiembre de 2026 no tienen ventas (mensaje E5)
    if (hasta < '2026-09-01') {
      return { desde, hasta, sin_ventas: true, mensaje: 'No hubo pedidos confirmados en este periodo.', productos: [] };
    }
    const dias = (new Date(hasta) - new Date(desde)) / 86400000 + 1;
    const factor = Math.min(1, Math.max(0.15, dias / 30));
    const productos = BASE.map((p) => ({
      ...p,
      unidades: Math.max(1, Math.round(p.unidades * factor)),
      monto: (Number(p.monto) * factor).toFixed(2),
      variantes: p.variantes.map((v) => ({ ...v, unidades: Math.max(1, Math.round(v.unidades * factor)) })),
    })).sort((a, b) => b.unidades - a.unidades || Number(b.monto) - Number(a.monto));
    return { desde, hasta, sin_ventas: false, mensaje: null, productos };
  }
  return apiFetch(`/admin/ranking-productos?desde=${desde}&hasta=${hasta}`);
}
