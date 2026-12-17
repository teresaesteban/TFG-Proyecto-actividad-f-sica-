import { PASSWORD_MIN_LENGTH } from '@/constants/app';

// Validación en el navegador: da el aviso en el propio campo antes de llamar a la API.
// El servidor vuelve a validarlo todo (es la autoridad); estos mensajes coinciden con los suyos.

export const MESSAGES = {
  required: 'Obligatorio',
  email: 'Escribe un correo válido (p. ej. nombre@dominio.es)',
  nif: 'NIF/NIE no válido: revisa los números y la letra',
  date: 'Fecha no válida',
  number: 'Debe ser un número',
  passwordLength: `Mínimo ${PASSWORD_MIN_LENGTH} caracteres`,
  passwordMatch: 'Las contraseñas no coinciden',
};

const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

export const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

/** Solo la dirección (sin nombre ni "<...>"), con dominio y extensión. */
export const isEmail = (value) => /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[a-z]{2,}$/i.test(String(value ?? '').trim());

/** DNI (8 cifras + letra) o NIE (X/Y/Z + 7 cifras + letra) con letra de control correcta. */
export function isValidNif(value) {
  const nif = String(value ?? '')
    .trim()
    .toUpperCase();
  if (!/^[0-9XYZ][0-9]{7}[A-Z]$/.test(nif)) return false;
  const number = Number(nif.slice(0, 8).replace('X', '0').replace('Y', '1').replace('Z', '2'));
  return NIF_LETTERS[number % 23] === nif[8];
}

/** AAAA-MM-DD y que exista (rechaza 2026-02-30). */
export function isIsoDate(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

export const isNumber = (value) => !isBlank(value) && Number.isFinite(Number(String(value).replace(',', '.')));

/** Reglas reutilizables: cada una devuelve el mensaje de error o '' si el valor es correcto. */
export const rules = {
  required:
    (message = MESSAGES.required) =>
    (value) =>
      isBlank(value) ? message : '',
  email: () => (value) => (!isBlank(value) && !isEmail(value) ? MESSAGES.email : ''),
  nif: () => (value) => (!isBlank(value) && !isValidNif(value) ? MESSAGES.nif : ''),
  date: () => (value) => (!isBlank(value) && !isIsoDate(value) ? MESSAGES.date : ''),
  number: () => (value) => (!isBlank(value) && !isNumber(value) ? MESSAGES.number : ''),
  minLength: (min, message) => (value) =>
    !isBlank(value) && String(value).trim().length < min ? (message ?? `Mínimo ${min} caracteres`) : '',
  maxLength: (max) => (value) => (!isBlank(value) && String(value).length > max ? `Máximo ${max} caracteres` : ''),
  pattern: (regex, message) => (value) => (!isBlank(value) && !regex.test(String(value).trim()) ? message : ''),
  password: () => (value) => (!isBlank(value) && String(value).length < PASSWORD_MIN_LENGTH ? MESSAGES.passwordLength : ''),
  sameAs:
    (field, message = MESSAGES.passwordMatch) =>
    (value, values) =>
      !isBlank(value) && value !== values[field] ? message : '',
};

/**
 * Valida `values` con un esquema { campo: [regla, ...] } (las reglas reciben (valor, todosLosValores)).
 * Devuelve { campo: mensaje } solo con los campos que fallan (vacío = todo correcto).
 */
export function validate(values, schema) {
  const errors = {};
  for (const [field, fieldRules] of Object.entries(schema)) {
    for (const rule of fieldRules) {
      const message = rule(values[field], values);
      if (message) {
        errors[field] = message;
        break;
      }
    }
  }
  return errors;
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;
