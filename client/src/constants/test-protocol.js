// Ficha individual con la misma estructura que el formulario de introducción de datos de FitBack
// (batería ALPHA-Fit): cada prueba con lo que mide, su unidad y una instrucción breve.
// Las pruebas del catálogo que no estén aquí (añadidas por administración) se muestran al final.
export const TEST_PROTOCOL = [
  { clave: 'talla', mide: 'Antropometría', instruccion: 'Descalzo, de espaldas al tallímetro y mirando al frente. Anota con un decimal.' },
  { clave: 'peso', mide: 'Antropometría', instruccion: 'Descalzo y con ropa ligera. Precisión de 0,1 kg.' },
  { clave: 'cintura', mide: 'Composición corporal', instruccion: 'Cinta a la altura del ombligo, al final de una espiración normal.' },
  {
    clave: 'palier',
    mide: 'Capacidad cardiorrespiratoria',
    instruccion: 'Se hace una sola vez y al final de la sesión. Anota el último periodo completado (p. ej. 6,5).',
  },
  { clave: 'salto', mide: 'Potencia muscular', instruccion: 'Pies juntos y sin carrerilla. Anota el mejor de dos saltos.' },
  {
    clave: 'dinamometria',
    mide: 'Fuerza muscular',
    instruccion: 'Dos intentos con cada mano. Anota la media de la mejor marca de cada mano.',
  },
  {
    clave: 'flexion',
    mide: 'Flexibilidad',
    instruccion: 'Sentado, piernas estiradas. Anota el mejor de dos intentos (puede ser negativo).',
  },
];

export const SAFETY_NOTE =
  'Antes de empezar: calentamiento de 5 a 10 minutos y sin ejercicio intenso en las 48 horas previas. La prueba de ida y vuelta, siempre la última de la sesión.';

const BY_KEY = new Map(TEST_PROTOCOL.map((test, index) => [test.clave, { ...test, index }]));

/** Pruebas medibles en el orden de la ficha. */
export const inProtocolOrder = (activities) =>
  [...activities].sort(
    (a, b) => (BY_KEY.get(a.Clave)?.index ?? Number.MAX_SAFE_INTEGER) - (BY_KEY.get(b.Clave)?.index ?? Number.MAX_SAFE_INTEGER),
  );

export const protocolFor = (activity) => BY_KEY.get(activity.Clave) ?? { mide: null, instruccion: null };
