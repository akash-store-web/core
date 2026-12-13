/*
  Textos fijos de la página de Inicio (diseño «Inicio», Claude Design).
  Los precios «Desde» y la foto de portada NO están aquí: salen del catálogo real.
  Para cambiar un texto, basta con editarlo en este archivo.
*/

// Descripción de cada categoría, por su slug (el mismo que usa el filtro de HU007: ?categoria=pulseras).
// Una categoría nueva sin texto aquí se muestra igual, solo con su nombre y precio.
export const TEXTOS_CATEGORIA = {
  'boxes-y-kits': 'Combinaciones de piedras, inciensos y velas, listas para regalar o para empezar tu ritual.',
  pulseras: 'Cuentas de piedra natural de 8 mm, la de los 7 chakras con lava volcánica y la de ojo turco.',
  'collares-y-colgantes': 'Puntas de amatista y cuarzo natural, con cadena de acero quirúrgico o cordón regulable.',
  anillos: 'Plata 925 con piedra natural facetada, y anillos ajustables con ojo turco.',
  'roll-on': 'Aceite esencial de 10 ml con chips de piedra en su interior, para muñecas y cuello.',
  'inciensos-y-limpieza-energetica': 'Varitas orgánicas de combustión lenta: palo santo, lavanda, sándalo y ruda.',
  'decoracion-y-amuletos': 'Drusas, piedras en bruto y amuletos para tu espacio.',
};

// Orden en que se muestran las categorías mientras carga el catálogo (o si no carga).
export const CATEGORIAS_BASE = [
  'Boxes y kits',
  'Pulseras',
  'Collares y colgantes',
  'Anillos',
  'Roll-on',
  'Inciensos y limpieza energética',
  'Decoración y amuletos',
];

// Las 13 intenciones confirmadas por la propietaria el 09/11/2026 (AKASH-178).
export const INTENCIONES = [
  'Protección',
  'Abundancia y prosperidad',
  'Amor propio y sanación',
  'Calma y paz interior',
  'Claridad mental',
  'Comunicación',
  'Creatividad y motivación',
  'Energía y vitalidad',
  'Equilibrio emocional',
  'Intuición y conexión espiritual',
  'Buena suerte',
  'Transformación personal',
  'Confianza y fuerza personal',
];

/*
  Piedras en orden de ventas (la más vendida primero), según el diseño.
  Es una lista fija: el ranking real (HU020) es del panel y necesita sesión, así que la tienda
  pública no puede leerlo. Si la propietaria quiere otro orden, se cambia aquí.
*/
export const PIEDRAS = [
  { nombre: 'Amatista', texto: 'Se le atribuye calma, intuición y descanso.', intenciones: ['Transformación personal', 'Protección', 'Equilibrio emocional'] },
  { nombre: 'Cuarzo rosa', texto: 'Piedra del amor propio y la armonía en las relaciones.', intenciones: ['Amor propio y sanación', 'Calma y paz interior'] },
  { nombre: 'Citrino', texto: 'Asociada a la abundancia, la alegría y la creatividad.', intenciones: ['Abundancia y prosperidad', 'Energía y vitalidad', 'Creatividad y motivación'] },
  { nombre: 'Ojo de tigre', texto: 'Asociada a la protección, la confianza y la determinación.', intenciones: ['Protección', 'Confianza y fuerza personal', 'Claridad mental', 'Abundancia y prosperidad'] },
  { nombre: 'Turmalina negra', texto: 'Considerada protectora frente a energías negativas.', intenciones: ['Protección'] },
  { nombre: 'Pirita', texto: 'Piedra tradicional de la prosperidad y la buena suerte.', intenciones: ['Abundancia y prosperidad', 'Confianza y fuerza personal', 'Energía y vitalidad'] },
  { nombre: 'Jade', texto: 'Asociada al equilibrio, la serenidad y la buena fortuna.', intenciones: ['Protección', 'Abundancia y prosperidad', 'Buena suerte'] },
  { nombre: 'Howlita', texto: 'Se le atribuye paciencia y calma ante el estrés.', intenciones: ['Calma y paz interior', 'Comunicación', 'Intuición y conexión espiritual'] },
  { nombre: 'Piedra luna', texto: 'Vinculada a la intuición, los ciclos y la feminidad.', intenciones: ['Intuición y conexión espiritual', 'Equilibrio emocional'] },
  { nombre: 'Lapislázuli', texto: 'Asociada a la sabiduría, la verdad y la comunicación.', intenciones: ['Comunicación', 'Protección', 'Claridad mental'] },
  { nombre: 'Cuarzo ahumado', texto: 'Se le atribuye arraigo y liberación de tensiones.', intenciones: ['Protección', 'Transformación personal', 'Claridad mental'] },
  { nombre: 'Labradorita', texto: 'Considerada piedra de la transformación y la protección del aura.', intenciones: ['Intuición y conexión espiritual', 'Creatividad y motivación', 'Transformación personal'] },
];

export const PIEDRAS_A_MOSTRAR = 3;

// "7" → "Siete" para el título «Siete familias de piezas».
const NUMEROS = ['', 'Una', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'];
export const numeroEnLetras = (n) => NUMEROS[n] ?? String(n);
