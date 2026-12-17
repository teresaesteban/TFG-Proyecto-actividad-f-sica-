import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { EXEC_ENVIRONMENT } from './constants/env';
import { INTERNAL_ROUTES } from './constants/internal-routes';
import { ActivitiesModule } from './modules/activities/activities.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CalculationModule } from './modules/calculation/calculation.module';
import { CentersModule } from './modules/centers/centers.module';
import { DatabaseModule } from './modules/database/database.module';
import { ExportModule } from './modules/export/export.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { MailModule } from './modules/mail/mail.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { RecordsModule } from './modules/records/records.module';
import { ReferencesModule } from './modules/references/references.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SeedModule } from './modules/seed/seed.module';
import { StudentsModule } from './modules/students/students.module';
import { TeachersModule } from './modules/teachers/teachers.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    LoggerModule.forRoot({
      exclude: INTERNAL_ROUTES,
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        formatters: { level: (label) => ({ level: label }) },
        messageKey: 'message',
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        transport: EXEC_ENVIRONMENT.LOCAL ? { options: { colorize: true }, target: 'pino-pretty' } : undefined,
      },
    }),
    // Infraestructura compartida (módulos globales)
    DatabaseModule,
    AuditModule,
    AuthModule,
    IdentityModule,
    MailModule,
    CalculationModule,
    // Funcionalidades
    ActivitiesModule,
    CentersModule,
    ExportModule,
    HealthModule,
    ProjectsModule,
    RecordsModule,
    ReferencesModule,
    ReportsModule,
    SeedModule,
    StudentsModule,
    TeachersModule,
    UsersModule,
  ],
})
export class AppModule {}
