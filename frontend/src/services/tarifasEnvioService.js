import { ApiError, apiFetch } from './http.js';

// DEMO (AKASH-217 / HU036 E7): true = datos de ejemplo, en memoria.
export const USAR_DATOS_DEMO = true;
const esperar = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/*
  Forma esperada: GET /admin/tarifas-envio → [{ distrito_id, distrito, costo: "10.00" }]
  PUT /admin/tarifas-envio/{distrito_id} body { costo: "10.00" } (> 0, 2 decimales).
  Tarifas referenciales de la propietaria (22/11/2026); faltan Rímac y otros distritos.
*/
const GRUPOS = [
  ['8.00', ['La Molina']],
  ['10.00', ['Ate', 'Santa Anita', 'San Luis', 'San Borja', 'Surco']],
  ['12.00', ['Miraflores', 'Surquillo', 'San Juan de Miraflores', 'Chorrillos', 'Barranco', 'San Isidro', 'Lince', 'Magdalena', 'Jesús María', 'La Victoria', 'El Agustino', 'Cercado de Lima', 'Breña', 'Pueblo Libre']],
  ['14.00', ['Callao', 'Los Olivos', 'San Martín de Porres', 'Independencia', 'San Juan de Lurigancho', 'San Miguel', 'Villa el Salvador', 'Villa María del Triunfo']],
];

let contador = 0;
const tarifas = GRUPOS.flatMap(([costo, nombres]) =>
  nombres.map((distrito) => ({ distrito_id: ++contador, distrito, costo })),
).sort((a, b) => a.distrito.localeCompare(b.distrito, 'es'));

export async function listarTarifas() {
  if (USAR_DATOS_DEMO) {
    await esperar();
    return structuredClone(tarifas);
  }
  return apiFetch('/admin/tarifas-envio');
}

export async function actualizarTarifa(distritoId, costo) {
  if (USAR_DATOS_DEMO) {
    await esperar();
    if (!(Number(costo) > 0)) throw new ApiError('El costo debe ser mayor a 0.', 422);
    const t = tarifas.find((x) => x.distrito_id === distritoId);
    if (!t) throw new ApiError('Distrito no encontrado.', 404);
    t.costo = Number(costo).toFixed(2);
    return { ...t };
  }
  return apiFetch(`/admin/tarifas-envio/${distritoId}`, { method: 'PUT', body: { costo } });
}
