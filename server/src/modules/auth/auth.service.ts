import crypto from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';

import { now } from '@/common/utils/dates';
import { DUMMY_HASH, hashPassword, verifyPassword } from '@/common/utils/password';
import { APP_URL, DEMO_MODE, DEMO_PASSWORD_DEV, secret } from '@/constants/env';
import { DatabaseService } from '../database/database.service';
import { Usuario } from '../database/types';
import { MailService } from '../mail/mail.service';
import { FAMILY_SIGNUP_DEMO_CODE } from '../seed/seed.data';

const TOKEN_TTL_MS = 12 * 3600 * 1000;
const RESET_TTL_MS = 3600 * 1000;
const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

// Autenticación local con correo + contraseña (hash scrypt) y token firmado con HMAC.
// El flujo OIDC (código + PKCE) contra Keycloak (RNF-02) puede sustituirla más adelante:
// la API solo depende de req.user, así que cambiar el proveedor no toca el resto.
@Injectable()
export class AuthService implements OnModuleInit {
  private readonly secret = secret('ARAFIT_TOKEN_SECRET', 'arafit-dev-secret');

  constructor(
    private readonly db: DatabaseService,
    private readonly mail: MailService,
  ) {}

  /** BD creadas antes de haber contraseñas: en modo demo, los usuarios sintéticos sin contraseña reciben la de demo. */
  onModuleInit() {
    if (!DEMO_MODE()) return;
    const pending = this.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM Usuario WHERE ContrasenaHash IS NULL AND IdExterno LIKE 'demo|%'",
    );
    if (!pending?.n) return;
    const hash = hashPassword(secret('ARAFIT_DEMO_PASSWORD', DEMO_PASSWORD_DEV));
    this.db.run("UPDATE Usuario SET ContrasenaHash = ? WHERE ContrasenaHash IS NULL AND IdExterno LIKE 'demo|%'", hash);
  }

  private sign(body: string): string {
    return crypto.createHmac('sha256', this.secret).update(body).digest('base64url');
  }

  issueToken(idU: number): string {
    const body = Buffer.from(JSON.stringify({ idU, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
    return `${body}.${this.sign(body)}`;
  }

  private readToken(token?: string): { idU: number } | null {
    const [body, signature] = (token ?? '').split('.');
    if (!body || !signature) return null;
    const expected = Buffer.from(this.sign(body));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
      return payload.exp > Date.now() ? payload : null;
    } catch {
      return null;
    }
  }

  authenticate(token?: string): Usuario {
    const payload = this.readToken(token);
    const user = payload && this.db.get<Usuario>('SELECT * FROM Usuario WHERE IdU = ? AND FechaBaja IS NULL', payload.idU);
    if (!user) throw new UnauthorizedException({ error: 'No autenticado' });
    return user;
  }

  /** Respuesta de login: token + datos públicos del usuario. */
  startSession(idU: number) {
    const user = this.db.get<Usuario>('SELECT * FROM Usuario WHERE IdU = ?', idU) as Usuario;
    return { token: this.issueToken(idU), usuario: this.toPublic(user) };
  }

  findActiveByEmail(correo: string): Usuario | undefined {
    return this.db.get<Usuario>('SELECT * FROM Usuario WHERE Correo = ? AND FechaBaja IS NULL', correo.trim().toLowerCase());
  }

  /** Comprueba correo y contraseña. Mismo coste y mismo error tanto si el correo no existe como si la contraseña falla. */
  verifyCredentials(correo: string, contrasena: string): Usuario | null {
    const user = this.findActiveByEmail(correo);
    const ok = verifyPassword(contrasena, user?.ContrasenaHash ?? DUMMY_HASH);
    return user?.ContrasenaHash && ok ? user : null;
  }

  /** Crea una cuenta local. Lanza 409 si el correo ya está en uso (también por cuentas dadas de baja). */
  createUser(data: {
    perfil: string;
    correo: string;
    nombre: string;
    contrasena: string;
    idC?: number | null;
    idPA?: number | null;
  }): number {
    const correo = data.correo.trim().toLowerCase();
    if (this.db.get('SELECT 1 FROM Usuario WHERE Correo = ?', correo)) {
      throw new ConflictException({ error: 'Ya existe una cuenta con ese correo' });
    }
    return Number(
      this.db.run(
        'INSERT INTO Usuario (IdC, IdPA, IdExterno, Perfil, Correo, Nombre, ContrasenaHash, FechaAlta) VALUES (?,?,?,?,?,?,?,?)',
        data.idC ?? null,
        data.idPA ?? null,
        `local|${correo}`,
        data.perfil,
        correo,
        data.nombre.trim(),
        hashPassword(data.contrasena),
        now(),
      ).lastInsertRowid,
    );
  }

  setPassword(idU: number, contrasena: string) {
    this.db.run('UPDATE Usuario SET ContrasenaHash = ? WHERE IdU = ?', hashPassword(contrasena), idU);
  }

  /**
   * "He olvidado mi contraseña": si el correo es de un usuario activo, le envía un enlace de un solo uso válido 1 h.
   * Responde igual exista o no el correo, para no revelar qué cuentas hay.
   */
  async requestPasswordReset(correo: string): Promise<Usuario | null> {
    const user = this.findActiveByEmail(correo);
    if (!user) return null;
    const token = crypto.randomBytes(32).toString('base64url');
    this.db.run(
      'INSERT INTO RecuperacionContrasena (TokenHash, IdU, Expira) VALUES (?,?,?)',
      sha256(token),
      user.IdU,
      Date.now() + RESET_TTL_MS,
    );
    const link = `${APP_URL()}/restablecer?token=${token}`;
    await this.mail.send({
      to: user.Correo,
      subject: 'ARAFIT · Restablecer la contraseña',
      text: [
        `Hola${user.Nombre ? `, ${user.Nombre}` : ''}:`,
        '',
        'Hemos recibido una solicitud para restablecer la contraseña de tu cuenta de ARAFIT.',
        'Abre este enlace para elegir una contraseña nueva (caduca en 1 hora y solo sirve una vez):',
        '',
        link,
        '',
        'Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.',
      ].join('\n'),
    });
    return user;
  }

  /** Cambia la contraseña con un enlace de recuperación válido y anula los demás enlaces pendientes del usuario. */
  resetPasswordWithToken(token: string, nueva: string): Usuario {
    const row = this.db.get<{ IdU: number; Expira: number; Usado: number }>(
      'SELECT IdU, Expira, Usado FROM RecuperacionContrasena WHERE TokenHash = ?',
      sha256(token),
    );
    const user =
      row && !row.Usado && row.Expira > Date.now()
        ? this.db.get<Usuario>('SELECT * FROM Usuario WHERE IdU = ? AND FechaBaja IS NULL', row.IdU)
        : undefined;
    if (!user) throw new BadRequestException({ error: 'El enlace no es válido o ha caducado. Pide uno nuevo.' });
    this.db.transaction(() => {
      this.setPassword(user.IdU, nueva);
      this.db.run('UPDATE RecuperacionContrasena SET Usado = 1 WHERE IdU = ?', user.IdU);
    });
    return user;
  }

  demoUsers() {
    return {
      contrasena: secret('ARAFIT_DEMO_PASSWORD', DEMO_PASSWORD_DEV),
      codigoFamilia: FAMILY_SIGNUP_DEMO_CODE,
      usuarios: this.db.all("SELECT Correo, Nombre, Perfil FROM Usuario WHERE FechaBaja IS NULL AND IdExterno LIKE 'demo|%' ORDER BY IdU"),
    };
  }

  toPublic(u: Usuario) {
    return { id: u.IdU, nombre: u.Nombre, correo: u.Correo, perfil: u.Perfil, idC: u.IdC, idPA: u.IdPA };
  }
}
