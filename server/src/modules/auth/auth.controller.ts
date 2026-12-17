import { BadRequestException, Body, Controller, Get, HttpCode, NotFoundException, Post, UnauthorizedException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { Ctx, Public } from '@/common/decorators';
import { RequestContext } from '@/common/request-context';
import { DEMO_MODE } from '@/constants/env';
import { AuditService } from '../audit/audit.service';
import { AuthService } from './auth.service';
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, ResetPasswordDto } from './dto/login.dto';
import { LoginThrottle } from './login-throttle';

const BAD_CREDENTIALS = 'Correo o contraseña incorrectos';

@ApiTags('Sesión')
@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly throttle: LoginThrottle,
  ) {}

  /** Solo en modo demostración: perfiles sintéticos y su contraseña común para entrar con un clic. */
  @Public()
  @Get('auth/demo-usuarios')
  demoUsers() {
    if (!DEMO_MODE()) throw new NotFoundException({ error: 'No disponible' });
    return this.auth.demoUsers();
  }

  @Public()
  @Post('auth/login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Ctx() ctx: RequestContext) {
    this.throttle.assertAllowed(dto.correo, ctx.ip);
    const user = this.auth.verifyCredentials(dto.correo, dto.contrasena);
    if (!user) {
      this.throttle.fail(dto.correo, ctx.ip);
      throw new UnauthorizedException({ error: BAD_CREDENTIALS });
    }
    this.throttle.succeed(dto.correo);
    this.audit.log({ ...ctx, user }, 'login', 'Usuario', user.IdU);
    return { token: this.auth.issueToken(user.IdU), usuario: this.auth.toPublic(user) };
  }

  /** Envía un enlace de recuperación. Siempre responde lo mismo, exista o no la cuenta. */
  @Public()
  @Post('auth/olvide-contrasena')
  @HttpCode(200)
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Ctx() ctx: RequestContext) {
    // Límite de solicitudes por correo e IP: evita usar la función para inundar un buzón de correos.
    const key = `reset:${dto.correo}`;
    this.throttle.assertAllowed(key, ctx.ip);
    this.throttle.fail(key, ctx.ip);
    const user = await this.auth.requestPasswordReset(dto.correo);
    if (user) this.audit.log({ ...ctx, user }, 'solicitar_recuperacion', 'Usuario', user.IdU);
    return { ok: true, mensaje: 'Si el correo corresponde a una cuenta, recibirás un enlace para restablecer la contraseña.' };
  }

  @Public()
  @Post('auth/restablecer-contrasena')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto, @Ctx() ctx: RequestContext) {
    const user = this.auth.resetPasswordWithToken(dto.token, dto.nueva);
    this.throttle.succeed(user.Correo);
    this.audit.log({ ...ctx, user }, 'restablecer_contrasena', 'Usuario', user.IdU);
    return { ok: true };
  }

  @ApiBearerAuth()
  @Post('auth/cambiar-contrasena')
  @HttpCode(200)
  changePassword(@Body() dto: ChangePasswordDto, @Ctx() ctx: RequestContext) {
    if (!this.auth.verifyCredentials(ctx.user.Correo, dto.actual)) {
      throw new BadRequestException({ error: 'La contraseña actual no es correcta' });
    }
    this.auth.setPassword(ctx.user.IdU, dto.nueva);
    this.audit.log(ctx, 'cambiar_contrasena', 'Usuario', ctx.user.IdU);
    return { ok: true };
  }

  @ApiBearerAuth()
  @Get('me')
  me(@Ctx() ctx: RequestContext) {
    return this.auth.toPublic(ctx.user);
  }
}
