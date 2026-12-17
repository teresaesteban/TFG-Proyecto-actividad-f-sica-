export const now = (): string => new Date().toISOString();
// Zona horaria de los centros (Aragón). Con UTC, entre las 0 y las 1-2 h "hoy" seguiría siendo ayer.
const TIME_ZONE = process.env.ARAFIT_TIMEZONE || 'Europe/Madrid';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Fecha de hoy (AAAA-MM-DD) en la zona horaria de los centros. */
export const today = (): string => dayFormat.format(new Date());

/** Fecha AAAA-MM-DD que existe de verdad (rechaza 2026-02-30, que Date.parse da por buena). */
export const isValidDate = (value?: string | null): boolean => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
