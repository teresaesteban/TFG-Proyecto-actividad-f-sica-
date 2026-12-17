import { Controller, Get } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { Public } from '@/common/decorators';
import { MailService } from './mail.service';

/** SOLO para las pruebas E2E (ARAFIT_E2E=true): deja leer los correos "enviados" sin SMTP. Nunca se registra en uso normal. */
@ApiExcludeController()
@Controller('e2e')
export class MailE2eController {
  constructor(private readonly mail: MailService) {}

  @Public()
  @Get('correos')
  outbox() {
    return this.mail.outbox;
  }
}
