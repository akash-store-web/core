import { apiFetch } from './http.js';

// DEMO (AKASH-236 / HU038): true = datos de ejemplo. Para integrar: false y ajustar nombres de campo.
export const USAR_DATOS_DEMO = true;
const esperar = (ms = 300) => new Promise((r) => setTimeout(r, ms));

/*
  Forma esperada de GET /admin/dashboard (a confirmar con el backend):
  {
    mes: { anio, mes },
    ventas_mes: "4850.00", ventas_mes_anterior: "4120.00",
    ticket_promedio: "92.50", ticket_promedio_anterior: "96.00",
    pedidos_pendientes: 7,
    productos_stock_bajo: 3,
    ventas_por_semana: [{ semana: 1, desde: "2026-11-01", total: "980.00" }, ...],
    semaforo: { ventas, ticket, pendientes, stock }   // "verde" | "ambar" | "rojo", lo calcula el backend
  }
*/
const DEMO = {
  mes: { anio: 2026, mes: 11 },
  ventas_mes: '4850.00',
  ventas_mes_anterior: '4120.00',
  ticket_promedio: '92.50',
  ticket_promedio_anterior: '96.00',
  pedidos_pendientes: 7,
  productos_stock_bajo: 3,
  ventas_por_semana: [
    { semana: 1, desde: '2026-11-01', total: '980.00' },
    { semana: 2, desde: '2026-11-08', total: '1340.00' },
    { semana: 3, desde: '2026-11-15', total: '1120.00' },
    { semana: 4, desde: '2026-11-22', total: '1410.00' },
  ],
  semaforo: { ventas: 'verde', ticket: 'ambar', pendientes: 'rojo', stock: 'ambar' },
};

export async function obtenerDashboard() {
  if (USAR_DATOS_DEMO) {
    await esperar();
    return structuredClone(DEMO);
  }
  return apiFetch('/admin/dashboard');
}
