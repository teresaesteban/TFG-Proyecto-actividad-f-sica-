import { isBlank, rules } from '@/utils/validators';

const num = (value) => (isBlank(value) ? null : Number(String(value).replace(',', '.')));

// Reglas que relacionan campos: mínimo < máximo y alertas dentro del rango válido.
const lessThan = (otherField, message) => (value, values) => {
  const a = num(value);
  const b = num(values[otherField]);
  return a !== null && b !== null && !Number.isNaN(a) && !Number.isNaN(b) && a >= b ? message : '';
};
const notBefore = (otherField, message) => (value, values) =>
  !isBlank(value) && !isBlank(values[otherField]) && value < values[otherField] ? message : '';

const NAME = [rules.minLength(2, 'Mínimo 2 caracteres'), rules.maxLength(120)];

export const TEACHER_FIELDS = [
  { name: 'nif', label: 'NIF/NIE', required: true, rules: [rules.nif()] },
  { name: 'nombre', label: 'Nombre', required: true, rules: NAME },
  { name: 'apellido1', label: 'Primer apellido', required: true, rules: NAME },
  { name: 'apellido2', label: 'Segundo apellido', rules: [rules.maxLength(120)] },
  { name: 'correo', label: 'Correo institucional', type: 'email', required: true },
];

export const CENTER_FIELDS = [
  {
    name: 'codigoCentro',
    label: 'Código de centro',
    required: true,
    placeholder: '8 cifras, p. ej. 50000001',
    rules: [rules.pattern(/^\d{8}$/, 'El código de centro tiene 8 cifras')],
  },
  { name: 'nombre', label: 'Nombre', required: true, rules: NAME },
  { name: 'localidad', label: 'Localidad', rules: [rules.maxLength(120)] },
  {
    name: 'provincia',
    label: 'Provincia',
    type: 'select',
    options: [
      { value: 'Zaragoza', label: 'Zaragoza' },
      { value: 'Huesca', label: 'Huesca' },
      { value: 'Teruel', label: 'Teruel' },
    ],
  },
];

const LEVEL_FIELD = {
  name: 'nivel',
  label: 'Nivel',
  type: 'select',
  options: [
    { value: 'basico', label: 'Básico' },
    { value: 'avanzado', label: 'Avanzado' },
  ],
};

const RANGE_FIELDS = [
  { name: 'unidad', label: 'Unidad', placeholder: 'p. ej. cm, kg, s', rules: [rules.maxLength(20)] },
  {
    name: 'valorMin',
    label: 'Rango válido mín.',
    type: 'number',
    rules: [lessThan('valorMax', 'El mínimo debe ser menor que el máximo')],
  },
  { name: 'valorMax', label: 'Rango válido máx.', type: 'number' },
  {
    name: 'alertaMin',
    label: 'Alerta mín.',
    type: 'number',
    rules: [
      lessThan('alertaMax', 'La alerta mínima debe ser menor que la máxima'),
      (value, values) =>
        num(value) !== null && num(values.valorMin) !== null && num(value) < num(values.valorMin)
          ? 'Debe estar dentro del rango válido'
          : '',
    ],
  },
  {
    name: 'alertaMax',
    label: 'Alerta máx.',
    type: 'number',
    rules: [
      (value, values) =>
        num(value) !== null && num(values.valorMax) !== null && num(value) > num(values.valorMax)
          ? 'Debe estar dentro del rango válido'
          : '',
    ],
  },
  LEVEL_FIELD,
];

export const ACTIVITY_FIELDS = [
  {
    name: 'clave',
    label: 'Clave',
    required: true,
    placeholder: 'p. ej. salto_horizontal',
    rules: [rules.pattern(/^[a-z][a-z0-9_]{1,29}$/, 'Solo minúsculas, números y _ (empieza por letra)')],
  },
  { name: 'nombre', label: 'Nombre', required: true, rules: NAME },
  ...RANGE_FIELDS,
];

export const ACTIVITY_EDIT_FIELDS = [{ name: 'nombre', label: 'Nombre', required: true, rules: NAME }, ...RANGE_FIELDS];

export const EMPTY_STUDENT = { nif: '', nombre: '', apellido1: '', apellido2: '', fechaNac: '', sexo: 'F', idGr: '' };

export const PROJECT_FIELDS = [
  { name: 'nombre', label: 'Nombre del proyecto', required: true, rules: NAME },
  { name: 'descripcion', label: 'Descripción', rules: [rules.maxLength(1000)] },
  { name: 'fechaInicio', label: 'Fecha de inicio', type: 'date', required: true },
  {
    name: 'fechaFin',
    label: 'Fecha de fin',
    type: 'date',
    rules: [notBefore('fechaInicio', 'La fecha de fin no puede ser anterior a la de inicio')],
  },
];
