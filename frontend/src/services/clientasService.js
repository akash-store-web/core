import { apiFetch } from './http.js';

/*
  GET /admin/clientas (HU021, docs/API.md). Respuesta:
  {
    sin_clientas, mensaje, total_clientas, total_recurrentes,
    clientas: [{ telefono: "900000001", nombre, pedidos, monto_acumulado: "100.00",
                 recurrente, ultimo_pedido: "2026-11-20T15:00:00Z" }]
  }
*/
export const listarClientas = () => apiFetch('/admin/clientas');
