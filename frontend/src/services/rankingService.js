import { ApiError, apiFetch } from './http.js';

/*
  GET /admin/ventas/ranking-productos?desde=AAAA-MM-DD&hasta=AAAA-MM-DD (HU020, docs/API.md). Respuesta:
  {
    desde, hasta, sin_ventas, mensaje,
    productos: [{ posicion, producto_id, nombre, unidades, monto: "215.00",
                  variantes: [{ variante_id, nombre, unidades, monto }] }]
  }
  422 con detail en texto (fechas faltantes, inicio > fin, futuras, más de 12 meses): se muestra tal cual.
*/
export async function obtenerRanking(desde, hasta) {
  if (!desde || !hasta) throw new ApiError('Indica la fecha de inicio y la de fin', 422);
  if (desde > hasta) throw new ApiError('La fecha de inicio no puede ser posterior a la de fin', 422);
  const consulta = new URLSearchParams({ desde, hasta });
  return apiFetch(`/admin/ventas/ranking-productos?${consulta}`);
}
