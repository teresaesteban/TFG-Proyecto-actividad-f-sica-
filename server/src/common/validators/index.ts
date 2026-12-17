import { ValidateBy, ValidationOptions } from 'class-validator';

import { isValidDate } from '../utils/dates';
import { isValidNif } from '../utils/nif';

/** NIF/NIE español con letra de control correcta. */
export const IsNif = (options?: ValidationOptions) =>
  ValidateBy(
    { name: 'isNif', validator: { validate: (v) => typeof v === 'string' && isValidNif(v) } },
    {
      message: 'NIF/NIE no válido: revisa los números y la letra',
      ...options,
    },
  );

/** Fecha AAAA-MM-DD que existe (rechaza 2026-02-30). */
export const IsIsoDate = (options?: ValidationOptions) =>
  ValidateBy(
    {
      name: 'isIsoDate',
      validator: {
        validate: (v) => typeof v === 'string' && isValidDate(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v,
      },
    },
    { message: 'Fecha no válida', ...options },
  );

/** Texto con contenido (no vacío ni solo espacios). */
export const IsNotBlank = (options?: ValidationOptions) =>
  ValidateBy(
    { name: 'isNotBlank', validator: { validate: (v) => typeof v === 'string' && v.trim().length > 0 } },
    {
      message: 'Obligatorio',
      ...options,
    },
  );
