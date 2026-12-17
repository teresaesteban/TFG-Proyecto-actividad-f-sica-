import { ArgumentMetadata, Injectable, PipeTransform } from '@nestjs/common';

// Las contraseñas no se tocan: un espacio puede ser parte de ellas.
const KEEP = new Set(['contrasena', 'nueva', 'actual']);

const trimDeep = (value: unknown, key?: string): unknown => {
  if (typeof value === 'string') return key && KEEP.has(key) ? value : value.trim();
  if (Array.isArray(value)) return value.map((v) => trimDeep(v));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, trimDeep(v, k)]));
  }
  return value;
};

/** Quita los espacios de los extremos de todos los textos del cuerpo antes de validar. */
@Injectable()
export class TrimStringsPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    return metadata.type === 'body' ? trimDeep(value) : value;
  }
}
