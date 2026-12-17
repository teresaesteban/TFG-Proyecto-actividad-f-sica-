import { Logger as NestLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { setupApp } from './app.setup';
import { serveClient } from './common/static/serve-client';
import { CLIENT_DIR, CORS_ORIGINS, DEMO_MODE, EXEC_ENVIRONMENT, PORT, PROJECT_VERSION, TRUST_PROXY } from './constants/env';
import { INTERNAL_ROUTES } from './constants/internal-routes';
import { SeedService } from './modules/seed/seed.service';

export async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  setupApp(app);

  if (TRUST_PROXY()) app.getHttpAdapter().getInstance().set('trust proxy', TRUST_PROXY());
  app.enableCors({ origin: CORS_ORIGINS() });
  // Sin upgrade-insecure-requests: rompería la web servida por http://localhost (en producción las cabeceras las pone nginx).
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  if (CLIENT_DIR()) {
    if (serveClient(app, CLIENT_DIR())) NestLogger.log(`Web servida desde ${CLIENT_DIR()}`, 'Bootstrap');
    else NestLogger.warn(`ARAFIT_CLIENT_DIR=${CLIENT_DIR()} no contiene index.html: solo se sirve la API`, 'Bootstrap');
  }
  app.enableShutdownHooks();

  // Swagger solo fuera de PROD
  if (!EXEC_ENVIRONMENT.PROD) {
    const config = new DocumentBuilder()
      .setTitle('ARAFIT API')
      .setDescription('API de condición física del alumnado aragonés (datos sintéticos de demostración)')
      .setVersion(PROJECT_VERSION)
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    for (const route of INTERNAL_ROUTES) delete document.paths[route];
    SwaggerModule.setup('swagger', app, document);
  }

  const seeded = app.get(SeedService).seedIfEmpty();
  if (seeded) NestLogger.log(`Base de datos vacía: datos sintéticos cargados (${seeded.individuos} escolares)`, 'Bootstrap');
  if (DEMO_MODE()) app.get(SeedService).ensureFamilySignupCode();

  await app.listen(PORT());
  NestLogger.log(`API ARAFIT en http://localhost:${PORT()}/api`, 'Bootstrap');
}
