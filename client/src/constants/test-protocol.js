// Orden de la ficha individual e instrucción breve de cada prueba, siguiendo la batería ALPHA-Fit
// que usa FitBack: primero antropometría, después fuerza y flexibilidad, y la prueba de resistencia al final.
// Las pruebas del catálogo que no estén aquí (añadidas por administración) se muestran al final sin instrucción.
export const TEST_PROTOCOL = [
  { clave: 'talla', instruccion: 'Descalzo, de espaldas al tallímetro y mirando al frente. Anota con un decimal.' },
  { clave: 'peso', instruccion: 'Descalzo y con ropa ligera. Precisión de 0,1 kg.' },
  { clave: 'cintura', instruccion: 'Cinta a la altura del ombligo, al final de una espiración normal.' },
  { clave: 'dinamometria', instruccion: 'Dos intentos con cada mano. Anota la media de la mejor marca de cada mano.' },
  { clave: 'salto', instruccion: 'Pies juntos y sin carrerilla. Anota el mejor de dos saltos.' },
  { clave: 'flexion', instruccion: 'Sentado, piernas estiradas. Anota el mejor de dos intentos (puede ser negativo).' },
  { clave: 'palier', instruccion: 'Se hace una sola vez y al final. Anota el último periodo completado (p. ej. 6,5).' },
];

export const SAFETY_NOTE =
  'Antes de empezar: calentamiento de 5 a 10 minutos y sin ejercicio intenso en las 48 horas previas. La prueba de ida y vuelta, siempre la última.';

const ORDER = new Map(TEST_PROTOCOL.map((test, index) => [test.clave, index]));
const INSTRUCTIONS = new Map(TEST_PROTOCOL.map((test) => [test.clave, test.instruccion]));

/** Pruebas medibles en el orden de la ficha. */
export const inProtocolOrder = (activities) =>
  [...activities].sort((a, b) => (ORDER.get(a.Clave) ?? Number.MAX_SAFE_INTEGER) - (ORDER.get(b.Clave) ?? Number.MAX_SAFE_INTEGER));

export const instructionFor = (activity) => INSTRUCTIONS.get(activity.Clave) ?? null;
