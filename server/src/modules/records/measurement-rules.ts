import { isValidDate, today } from '@/common/utils/dates';

/** Edad mínima con la que una medición tiene sentido (el estudio es escolar: 6-16 años, con margen). */
export const MIN_MEASUREMENT_AGE = 3;
export const MAX_OBSERVATION_LENGTH = 500;
/** Tamaño máximo de un lote (sincronización o importación) para no bloquear el servidor. */
export const MAX_BATCH = 5000;

/** Lee un número admitiendo coma decimal ("12,5"). Devuelve NaN si no lo es. */
export function toNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return Number.NaN;
  return Number(value.trim().replace(',', '.'));
}

/**
 * Comprobaciones de una medición que no dependen del catálogo. Devuelve el motivo de rechazo o null.
 * Un valor fuera de rango NO se rechaza: se guarda marcado y se avisa (decisión acordada con el equipo investigador).
 */
export function measurementError(input: { lectura: unknown; fecha: unknown; observacion?: unknown }): string | null {
  const lectura = toNumber(input.lectura);
  if (!Number.isFinite(lectura)) return `Valor no numérico: ${String(input.lectura ?? '(vacío)')}`;
  if (typeof input.fecha !== 'string' || !isValidDate(input.fecha)) return `Fecha no válida: ${String(input.fecha ?? '(vacía)')}`;
  if (input.fecha > today()) return `La fecha ${input.fecha} es futura`;
  if (input.observacion != null && (typeof input.observacion !== 'string' || input.observacion.length > MAX_OBSERVATION_LENGTH))
    return `La observación admite como máximo ${MAX_OBSERVATION_LENGTH} caracteres`;
  return null;
}

/** La fecha de medición debe ser posterior al nacimiento con una edad razonable. */
export function ageError(edad: number | undefined | null, fecha: string): string | null {
  if (edad == null) return null;
  if (edad < 0) return `La fecha ${fecha} es anterior al nacimiento del escolar`;
  if (edad < MIN_MEASUREMENT_AGE) return `Con la fecha ${fecha} el escolar tendría ${edad.toFixed(1)} años: revisa la fecha`;
  return null;
}
