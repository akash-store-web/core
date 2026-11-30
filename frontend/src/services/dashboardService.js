import { apiFetch } from './http.js';

/*
  GET /admin/dashboard (HU038, docs/API.md). Mes en curso en hora de Lima. Respuesta:
  {
    anio, mes,
    ventas: { actual: { pedidos, total_productos, total_envio, total }, mes_anterior: {...}, variacion_pct: "32.26" | null },
    ticket_promedio: { actual: "68.33", mes_anterior: "77.50" },
    pedidos_pendientes: 2,
    stock_bajo: { umbral: 3, total: 1, limite: 20, variantes: [{ variante_id, producto_id, producto, variante, existencias }] },
    ventas_por_semana: [{ semana, desde, hasta, pedidos, total }],
    sin_ventas: false, mensaje: null
  }
  El semáforo NO lo calcula el backend: se aplica en DashboardAdmin (umbrales provisionales).
  401 → apiFetch cierra la sesión y manda al login.
*/
export const obtenerDashboard = () => apiFetch('/admin/dashboard');
