import { Global, Module } from '@nestjs/common';

import { MailService } from './mail.service';
import { MailE2eController } from './mail-e2e.controller';

const E2E = process.env.ARAFIT_E2E === 'true' && process.env.EXEC_ENVIRONMENT !== 'PROD';

@Global()
@Module({ controllers: E2E ? [MailE2eController] : [], providers: [MailService], exports: [MailService] })
export class MailModule {}
