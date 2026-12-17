import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

/** Mensajes en castellano para los errores que genera Nest/Express por su cuenta (en inglés). */
const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Petición no válida',
  401: 'Inicia sesión para continuar',
  403: 'No tienes permiso para esta acción',
  404: 'No encontrado',
  405: 'Operación no permitida',
  413: 'Los datos enviados son demasiado grandes',
  415: 'Formato de datos no admitido',
  429: 'Demasiadas peticiones. Espera un momento y vuelve a probar.',
};

/** Traduce los mensajes conocidos de Nest/Express. */
function translate(status: number, message: string): string {
  if (/numeric string is expected/i.test(message)) return 'Identificador no válido: debe ser un número';
  if (/^Cannot (GET|POST|PUT|DELETE|PATCH)/i.test(message)) return 'Esa dirección de la API no existe';
  if (/JSON|Unexpected token|Unexpected end/i.test(message)) return 'Los datos enviados no son JSON válido';
  return DEFAULT_MESSAGES[status] ?? message;
}

/** Errores de body-parser (cuerpo demasiado grande, JSON mal formado): no son HttpException pero traen su estado. */
const isClientHttpError = (e: unknown): e is { status: number; message: string; type?: string } =>
  typeof e === 'object' &&
  e !== null &&
  typeof (e as { status?: unknown }).status === 'number' &&
  (e as { status: number }).status >= 400 &&
  (e as { status: number }).status < 500;

/**
 * Normaliza todos los errores a `{ error: string, ...extras }`, el contrato que consume el cliente.
 * Los errores no controlados se registran y se devuelven como 500 sin filtrar detalles internos.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      // Las nuestras ya traen { error: 'mensaje' }; las de Nest traen { statusCode, message, error: 'Bad Request' }.
      const ours = typeof body === 'object' && body !== null && 'error' in body && !('statusCode' in body);
      if (ours) return res.status(status).json(body);
      const raw =
        typeof body === 'object' && body !== null && 'message' in body ? (body as { message: unknown }).message : exception.message;
      return res.status(status).json({ error: translate(status, Array.isArray(raw) ? String(raw[0]) : String(raw)) });
    }

    if (isClientHttpError(exception)) {
      const message =
        exception.type === 'entity.parse.failed' ? 'Los datos enviados no son JSON válido' : translate(exception.status, exception.message);
      return res.status(exception.status).json({ error: message });
    }

    this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: 'Error interno' });
  }
}
