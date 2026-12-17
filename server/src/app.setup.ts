import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TrimStringsPipe } from './common/pipes/trim-strings.pipe';
import { createValidationPipe } from './common/pipes/validation.pipe';

export const API_PREFIX = 'api';

/** Configuración común de la aplicación (la usan el arranque real y los tests e2e). */
export function setupApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new TrimStringsPipe(), createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  // Las importaciones CSV pueden superar el límite por defecto de 100 KB (máximo de la API: 5000 filas, ~6 MB)
  const express = app as Partial<NestExpressApplication>;
  express.useBodyParser?.('json', { limit: '6mb' });
  return app;
}
