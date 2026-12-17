import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { setupApp } from '@/app.setup';
import { DatabaseService } from '@/modules/database/database.service';
import { MailService } from '@/modules/mail/mail.service';
import { SeedService } from '@/modules/seed/seed.service';

export const DEMO_PASSWORD = 'arafit-demo';
export const TODAY = new Date().toISOString().slice(0, 10);

export interface TestApp {
  app: INestApplication;
  server: ReturnType<INestApplication['getHttpServer']>;
  db: DatabaseService;
  mail: MailService;
  /** Cabecera Authorization para un usuario demo (token cacheado). */
  as: (correo: string) => Promise<{ Authorization: string }>;
}

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = setupApp(moduleRef.createNestApplication());
  await app.init();
  moduleRef.get(SeedService).run();

  const server = app.getHttpServer();
  const tokens: Record<string, string> = {};
  const as = async (correo: string) => {
    if (!tokens[correo])
      tokens[correo] = (await request(server).post('/api/auth/login').send({ correo, contrasena: DEMO_PASSWORD })).body.token;
    return { Authorization: `Bearer ${tokens[correo]}` };
  };
  return { app, server, db: moduleRef.get(DatabaseService), mail: moduleRef.get(MailService), as };
}
