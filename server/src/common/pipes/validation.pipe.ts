import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

/** Primer mensaje de un campo; en listas de objetos (p. ej. valores[3].sexo) indica la fila: "Fila 4: ...". */
const firstMessage = (e: ValidationError): string | undefined => {
  const own = Object.values(e.constraints ?? {})[0];
  if (own) return own;
  for (const child of e.children ?? []) {
    const message = firstMessage(child);
    if (message) return /^\d+$/.test(child.property) && !child.constraints ? `Fila ${Number(child.property) + 1}: ${message}` : message;
  }
  return undefined;
};

/**
 * ValidationPipe global: respuesta `{ error, errores: { campo: mensaje } }`.
 * Con un único campo erróneo, `error` es el propio mensaje; con varios, 'Datos no válidos'.
 */
export const createValidationPipe = () =>
  new ValidationPipe({
    transform: true,
    whitelist: true,
    exceptionFactory: (errors) => {
      const errores = Object.fromEntries(errors.map((e) => [e.property, firstMessage(e) ?? 'Valor no válido']));
      const messages = Object.values(errores);
      return new BadRequestException({ error: messages.length === 1 ? messages[0] : 'Datos no válidos', errores });
    },
  });
