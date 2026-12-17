import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/**
 * Sirve la web compilada desde la propia API: la demo funciona con un solo proceso y sin proxy intermedio.
 * En producción (Docker) la sirve nginx y esto no se usa.
 */
export function serveClient(app: NestExpressApplication, dir: string): boolean {
  const root = path.resolve(dir);
  const index = path.join(root, 'index.html');
  if (!existsSync(index)) return false;

  app.useStaticAssets(root, {
    index: false,
    setHeaders: (res, file) => {
      // Los ficheros con hash no cambian nunca; index.html y el service worker se revalidan siempre.
      if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      else res.setHeader('Cache-Control', 'no-cache');
    },
  });
  // Rutas de la SPA (/, /recuperar, /escolares...): siempre index.html. Lo que empieza por /api o /swagger es de la API.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || /^\/(api|swagger)(\/|$)/.test(req.path) || !req.accepts('html')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
  return true;
}
