/*
  Lógica pura de la bandeja de pedidos del panel (HU017), sin React: se puede probar en Node.
*/

// Estados del filtro, en el orden de la HU (el backend acepta exactamente estos valores).
export const ESTADOS_PEDIDO = [
  { valor: 'pendiente', etiqueta: 'Pendiente' },
  { valor: 'confirmado', etiqueta: 'Confirmado' },
  { valor: 'enviado', etiqueta: 'Enviado' },
  { valor: 'entregado', etiqueta: 'Entregado' },
  { valor: 'cancelado', etiqueta: 'Cancelado' },
];

export const POR_PAGINA = 20; // E7

export const esEstadoValido = (valor) => ESTADOS_PEDIDO.some((e) => e.valor === valor);
export const etiquetaEstado = (valor) => ESTADOS_PEDIDO.find((e) => e.valor === valor)?.etiqueta ?? valor;

/*
  Los filtros viven en la URL (/adminPanel/pedidos?estado=pendiente&q=P-0012&pagina=2):
  así el botón Atrás funciona y la propietaria puede volver a la bandeja tal como la dejó.
  Lo que no es válido se ignora y se avisa (nunca rompe la página).
*/
export function leerFiltrosPedidos(params) {
  const avisos = [];

  let estado = params.get('estado') || null;
  if (estado && !esEstadoValido(estado)) {
    avisos.push(`El estado «${estado}» no existe; se muestran todos los pedidos.`);
    estado = null;
  }

  const q = (params.get('q') ?? '').trim().slice(0, 50);

  const textoPagina = params.get('pagina');
  const pagina = /^\d{1,4}$/.test(textoPagina ?? '') && Number(textoPagina) > 0 ? Number(textoPagina) : 1;

  return { estado, q, pagina, avisos };
}

// E7: corta la lista en páginas de 20. Si la página pedida no existe, se usa la última.
export function paginar(lista, pagina, porPagina = POR_PAGINA) {
  const total = lista.length;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const actual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (actual - 1) * porPagina;
  return {
    items: lista.slice(inicio, inicio + porPagina),
    pagina: actual,
    totalPaginas,
    total,
    desde: total === 0 ? 0 : inicio + 1,
    hasta: Math.min(inicio + porPagina, total),
  };
}

// Fecha y hora en Lima, sin importar la zona horaria de la computadora: "21/11/2026, 14:05".
const formatoFecha = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function fechaHoraLima(iso) {
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? '—' : formatoFecha.format(fecha);
}

// Celular guardado → 9 dígitos que empiezan con 9 (acepta "51987654321", "987 654 321"…). null si no sirve.
export function celularPeruano(telefono) {
  const celular = String(telefono ?? '').replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, '');
  return /^9\d{8}$/.test(celular) ? celular : null;
}

const primerNombre = (nombre) => String(nombre ?? '').trim().split(/\s+/)[0];

// Celular de 9 dígitos que empieza con 9 → enlace al chat de la clienta con un saludo ya escrito.
// Devuelve null si el número guardado no es válido (el botón no se muestra).
export function enlaceChatClienta({ telefono, nombre, numero }) {
  const celular = celularPeruano(telefono);
  if (!celular) return null;
  const nombreCorto = primerNombre(nombre);
  const mensaje = `Hola${nombreCorto ? ` ${nombreCorto}` : ''}, te escribo de Akash Store Perú por tu pedido ${numero}.`;
  return `https://wa.me/51${celular}?text=${encodeURIComponent(mensaje)}`;
}

/* ------------------------------------------------------------------ */
/*  HU039: avisar a la clienta cómo va su envío                        */
/*  Solo frontend: el courier y el código NO se guardan, solo van en   */
/*  el mensaje.                                                        */
/* ------------------------------------------------------------------ */

// E3: solo estos estados tienen aviso (pendiente, confirmado y cancelado no).
export const ESTADOS_CON_AVISO = ['enviado', 'entregado'];
export const tieneAviso = (estado) => ESTADOS_CON_AVISO.includes(estado);

export const COURIER_MAX = 40;
export const CODIGO_MAX = 40;

// Sugerencias para el campo Courier (se puede escribir cualquier otro).
export const COURIERS_SUGERIDOS = ['Shalom', 'Olva Courier', 'Marvisur', 'Cruz del Sur Cargo', 'Motorizado'];

// Quita espacios de más y corta al máximo (por si se pega un texto largo).
const limpiar = (texto, max) => String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// Texto del aviso, SIN codificar (sirve para la vista previa y para el enlace).
export function armarAvisoEnvio({ pedido, courier = '', codigo = '' }) {
  const nombreCorto = primerNombre(pedido.clienta?.nombre);
  const saludo = `Hola${nombreCorto ? ` ${nombreCorto}` : ''}, te escribimos de Akash Store Perú.`;

  if (pedido.estado === 'entregado') {
    // Escenario 2: confirma la entrega
    return [
      saludo,
      '',
      `Tu pedido ${pedido.numero} ya fue entregado (estado: Entregado).`,
      '¡Gracias por tu compra! Esperamos que lo disfrutes. Si tienes alguna duda, escríbenos por aquí.',
    ].join('\n');
  }

  // Escenario 1: el pedido salió. Courier y código solo si se escribieron (E4).
  const courierLimpio = limpiar(courier, COURIER_MAX);
  const codigoLimpio = limpiar(codigo, CODIGO_MAX);
  const destino = pedido.modalidad_entrega === 'delivery' && pedido.distrito ? ` a ${pedido.distrito}` : '';
  return [
    saludo,
    '',
    `Tu pedido ${pedido.numero} ya salió${destino} (estado: Enviado).`,
    ...(courierLimpio ? [`Courier: ${courierLimpio}`] : []),
    ...(codigoLimpio ? [`Código de seguimiento: ${codigoLimpio}`] : []),
    '',
    'Te avisaremos cuando se entregue. ¡Gracias por tu compra!',
  ].join('\n');
}

// Enlace de WhatsApp al celular registrado en el pedido. null si el estado no tiene aviso o el celular no sirve.
export function enlaceAvisoClienta({ pedido, courier, codigo }) {
  if (!tieneAviso(pedido.estado)) return null;
  const celular = celularPeruano(pedido.clienta?.telefono);
  if (!celular) return null;
  return `https://wa.me/51${celular}?text=${encodeURIComponent(armarAvisoEnvio({ pedido, courier, codigo }))}`;
}

// El backend guarda "Única" en los productos sin variantes: no aporta nada en pantalla.
export const nombreVariante = (variante) => (variante && variante !== 'Única' ? variante : null);


// HU018: a qué estados puede pasar un pedido (misma tabla que el backend) y cómo se llama cada botón.
export const TRANSICIONES = {
  pendiente: ['confirmado', 'cancelado'],
  confirmado: ['enviado', 'cancelado'],
  enviado: ['entregado'],
  entregado: [],
  cancelado: [],
};

const TEXTO_ACCION = {
  confirmado: 'Confirmar venta',
  enviado: 'Marcar como enviado',
  entregado: 'Marcar como entregado',
  cancelado: 'Cancelar pedido',
};

export const accionesDisponibles = (estado) =>
  (TRANSICIONES[estado] ?? []).map((valor) => ({ valor, texto: TEXTO_ACCION[valor] }));
