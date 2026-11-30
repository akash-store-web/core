import { apiFetch } from './http.js';

// DEMO (AKASH-224 / HU021): true = datos de ejemplo.
export const USAR_DATOS_DEMO = true;
const esperar = (ms = 300) => new Promise((r) => setTimeout(r, ms));

// Pon true para ver el mensaje de «sin clientas» (E5) en la demo.
export const DEMO_SIN_CLIENTAS = false;

/*
  Forma esperada de GET /admin/clientas:
  {
    sin_clientas: false, mensaje: null,
    clientas: [{ telefono: "987654321", nombre: "Lucía Paredes Rojas", pedidos: 3,
                 monto_total: "412.00", recurrente: true, ultimo_pedido: "2026-11-22" }]
  }
  telefono = identificador (9 dígitos normalizados). recurrente = 2+ pedidos confirmados/enviados/entregados.
*/
const CLIENTAS = [
  { telefono: '987654321', nombre: 'Lucía Paredes Rojas', pedidos: 4, monto_total: '512.00', recurrente: true, ultimo_pedido: '2026-11-22' },
  { telefono: '955123456', nombre: 'Camila Quispe Soto', pedidos: 3, monto_total: '287.50', recurrente: true, ultimo_pedido: '2026-11-18' },
  { telefono: '944001122', nombre: 'Andrea Salas Vega', pedidos: 2, monto_total: '198.00', recurrente: true, ultimo_pedido: '2026-11-05' },
  { telefono: '912888777', nombre: 'Valeria Núñez Díaz', pedidos: 1, monto_total: '85.00', recurrente: false, ultimo_pedido: '2026-11-27' },
  { telefono: '933456789', nombre: 'Mariana Torres León', pedidos: 1, monto_total: '64.00', recurrente: false, ultimo_pedido: '2026-10-30' },
];

export async function listarClientas() {
  if (USAR_DATOS_DEMO) {
    await esperar();
    if (DEMO_SIN_CLIENTAS) {
      return { sin_clientas: true, mensaje: 'Aún no hay pedidos confirmados, por eso no hay clientas que mostrar.', clientas: [] };
    }
    return { sin_clientas: false, mensaje: null, clientas: structuredClone(CLIENTAS) };
  }
  return apiFetch('/admin/clientas');
}
