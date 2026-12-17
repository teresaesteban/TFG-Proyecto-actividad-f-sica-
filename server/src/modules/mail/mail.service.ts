import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';

import { MAIL_CONFIG } from '@/constants/env';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
}

/**
 * Envío de correo por SMTP (p. ej. una cuenta de Gmail con contraseña de aplicación).
 * Sin SMTP configurado no envía nada: escribe el correo en el log y lo guarda en `outbox` (útil en local y en los tests).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  /** Últimos correos "enviados" cuando no hay SMTP. */
  readonly outbox: OutgoingMail[] = [];

  constructor() {
    const config = MAIL_CONFIG();
    this.from = config.from;
    this.transporter =
      config.host && config.user
        ? nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.port === 465,
            requireTLS: config.port !== 465,
            auth: config.user ? { user: config.user, pass: config.pass } : undefined,
          })
        : null;
  }

  get enabled(): boolean {
    return !!this.transporter;
  }

  async send(mail: OutgoingMail): Promise<void> {
    if (!this.transporter) {
      this.outbox.push(mail);
      if (this.outbox.length > 50) this.outbox.shift();
      this.logger.warn(`SMTP sin configurar. Correo para ${mail.to} («${mail.subject}»):\n${mail.text}`);
      return;
    }
    try {
      await this.transporter.sendMail({ from: this.from, ...mail });
    } catch (error) {
      // No se revela al usuario si el envío falla (evita filtrar qué correos existen); queda en el log.
      this.logger.error(`No se pudo enviar el correo a ${mail.to}: ${(error as Error).message}`);
    }
  }
}
