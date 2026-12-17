/** Fecha de hoy en la hora local del dispositivo (toISOString daría la de UTC: en España, ayer hasta la 1-2 h). */
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Admite coma decimal. Un texto vacío no es un cero: devuelve NaN.
export const parseDecimal = (text) => (String(text ?? '').trim() === '' ? Number.NaN : Number(String(text).trim().replace(',', '.')));

export const fullName = (person) => [person.nombre, person.apellido1, person.apellido2].filter(Boolean).join(' ');

export const groupLabel = (group) => `${group.Curso} ${group.Etiqueta}`;

export const plural = (n, singular, pluralForm) => (n === 1 ? singular : pluralForm);

export const toggleValue = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

// Admite coma decimal (1,5) además de punto.
export const nullIfEmpty = (value) => (value === '' || value == null ? null : Number(String(value).trim().replace(',', '.')));

/** Número con coma decimal para mostrar (máximo un decimal por defecto). */
export const formatDecimal = (value, digits = 1) => value.toLocaleString('es-ES', { maximumFractionDigits: digits });
