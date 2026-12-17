type Lms = { L: number; M: number; S: number };

// [clave, nombre, unidad, valorMin, valorMax, alertaMin, alertaMax, derivada, mejorSiMayor, nivel]
export const ACTIVITIES: [string, string, string, number, number, number, number, number, number, string][] = [
  ['peso', 'Peso', 'kg', 15, 120, 18, 90, 0, 0, 'basico'],
  ['talla', 'Talla', 'cm', 100, 210, 110, 195, 0, 0, 'basico'],
  ['cintura', 'Perímetro de cintura', 'cm', 35, 130, 40, 110, 0, 0, 'avanzado'],
  ['salto', 'Salto horizontal', 'cm', 30, 300, 60, 260, 0, 1, 'basico'],
  ['dinamometria', 'Dinamometría manual', 'kg', 3, 80, 5, 70, 0, 1, 'avanzado'],
  ['palier', 'Test de ida y vuelta de 20 m', 'palier', 0.5, 16, 1, 14, 0, 1, 'avanzado'],
  ['flexion', 'Flexión de tronco', 'cm', -10, 50, -5, 45, 0, 1, 'basico'],
  ['imc', 'IMC', 'kg/m²', 8, 45, 10, 40, 1, 0, 'basico'],
];

export const BASE_LMS: Record<string, (x: number) => Lms> = {
  peso: (x) => ({ M: 21 + 3.4 * x, S: 0.14, L: -0.5 }),
  talla: (x) => ({ M: 115 + 6 * x - 0.15 * x * x, S: 0.045, L: 1 }),
  cintura: (x) => ({ M: 52 + 2.3 * x, S: 0.09, L: 0 }),
  salto: (x) => ({ M: 100 + 8 * x, S: 0.15, L: 1 }),
  dinamometria: (x) => ({ M: 8 + 2.2 * x, S: 0.22, L: 1 }),
  palier: (x) => ({ M: 2.5 + 0.45 * x, S: 0.3, L: 1 }),
  flexion: (x) => ({ M: 18 + 0.3 * x, S: 0.35, L: 1 }),
  imc: (x) => ({ M: 15.3 + 0.45 * x, S: 0.11, L: -1.5 }),
};

export const SEX_FACTOR: Record<'M' | 'F', Record<string, number>> = {
  M: { salto: 1.08, dinamometria: 1.12, palier: 1.1, flexion: 0.9, talla: 1.01 },
  F: { flexion: 1.1, cintura: 0.98 },
};

export const FIRST_NAMES_M = [
  'Pablo',
  'Hugo',
  'Daniel',
  'Mateo',
  'Álvaro',
  'Adrián',
  'Diego',
  'Lucas',
  'Sergio',
  'Iván',
  'Javier',
  'Marcos',
];
export const FIRST_NAMES_F = ['Lucía', 'Sofía', 'Martina', 'Paula', 'Carmen', 'Julia', 'Alba', 'Irene', 'Noa', 'Claudia', 'Laura', 'Elena'];
export const LAST_NAMES = [
  'García',
  'Martínez',
  'López',
  'Sánchez',
  'Pérez',
  'Gómez',
  'Ruiz',
  'Hernández',
  'Jiménez',
  'Díaz',
  'Moreno',
  'Muñoz',
  'Navarro',
  'Gil',
  'Serrano',
  'Blasco',
  'Lacasa',
  'Ibáñez',
];

/** Código de familia de demostración para el escolar «Lucía». */
export const FAMILY_DEMO_CODE = 'FAMILIA1';

export function syntheticNif(n: number): string {
  const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
  const num = 90000000 + n;
  return `${num}${letters[num % 23]}`;
}

/** Código de familia SIN usar, para probar el registro de una familia nueva («Crear cuenta de familia»). */
export const FAMILY_SIGNUP_DEMO_CODE = 'NUEVAFAM';
