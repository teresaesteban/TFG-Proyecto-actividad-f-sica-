import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { now } from '@/common/utils/dates';
import { generatePassword } from '@/common/utils/password';
import { PROFILES } from '@/constants/profiles';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { Usuario } from '../database/types';
import { CreateUserDto } from './dto';

/** Gestión de cuentas por Administración técnica (todas menos docentes, que gestiona Dirección). */
@Injectable()
export class UsersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.db.all(
      `SELECT u.IdU, u.Correo, u.Nombre, u.Perfil, u.IdC, c.Nombre AS Centro, u.FechaAlta, u.FechaBaja
       FROM Usuario u LEFT JOIN Centro c ON c.IdC = u.IdC ORDER BY u.FechaBaja IS NOT NULL, u.Perfil, u.Nombre`,
    );
  }

  create(ctx: RequestContext, dto: CreateUserDto) {
    let idC: number | null = null;
    if (dto.perfil === PROFILES.PRINCIPAL) {
      if (!this.db.get('SELECT 1 FROM Centro WHERE IdC = ? AND FechaBaja IS NULL', dto.idC as number)) {
        throw new BadRequestException({ error: 'El centro no existe o está dado de baja' });
      }
      idC = dto.idC as number;
    }
    const contrasenaInicial = generatePassword();
    const idU = this.auth.createUser({ perfil: dto.perfil, correo: dto.correo, nombre: dto.nombre, contrasena: contrasenaInicial, idC });
    this.audit.log(ctx, 'crear', 'Usuario', idU, { perfil: dto.perfil, correo: dto.correo });
    return { idU, contrasenaInicial };
  }

  private findActive(id: number): Usuario {
    const user = this.db.get<Usuario>('SELECT * FROM Usuario WHERE IdU = ? AND FechaBaja IS NULL', id);
    if (!user) throw new NotFoundException({ error: 'No existe' });
    return user;
  }

  resetPassword(ctx: RequestContext, id: number) {
    const user = this.findActive(id);
    const contrasena = generatePassword();
    this.auth.setPassword(user.IdU, contrasena);
    this.audit.log(ctx, 'restablecer_contrasena', 'Usuario', user.IdU);
    return { contrasena };
  }

  deactivate(ctx: RequestContext, id: number) {
    const user = this.findActive(id);
    if (user.IdU === ctx.user.IdU) throw new BadRequestException({ error: 'No puedes darte de baja a ti mismo' });
    if (user.Perfil === PROFILES.TEACHER) {
      throw new BadRequestException({ error: 'Los docentes los da de baja Dirección (para traspasar sus registros)' });
    }
    if (user.Perfil === PROFILES.ADMIN) {
      const admins = this.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM Usuario WHERE Perfil = 'admin' AND FechaBaja IS NULL");
      if ((admins?.n ?? 0) <= 1) throw new BadRequestException({ error: 'Debe quedar al menos una cuenta de administración' });
    }
    this.db.run('UPDATE Usuario SET FechaBaja = ? WHERE IdU = ?', now(), user.IdU);
    this.audit.log(ctx, 'baja', 'Usuario', user.IdU);
    return { ok: true };
  }
}
