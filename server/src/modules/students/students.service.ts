import crypto from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { isValidDate, now, today } from '@/common/utils/dates';
import { PROFILES } from '@/constants/profiles';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { Grupo, Individuo, Matricula, Usuario, VinculoFamilia } from '../database/types';
import { IdentityService } from '../identity/identity.service';
import { ChangeGroupDto, CreateStudentDto, RegisterFamilyDto, TransferDto } from './dto';

/** Edad escolar admitida (de infantil a bachillerato, con margen). */
const MIN_STUDENT_AGE = 5;
const MAX_STUDENT_AGE = 18;

/** Años cumplidos en `day` (ambas fechas en formato YYYY-MM-DD). */
function ageOn(birth: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(birth.slice(0, 4));
  return day.slice(5) < birth.slice(5) ? years - 1 : years;
}

@Injectable()
export class StudentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  /** Grupos asignados a un docente; null si no tiene restricción (Dirección, o docente sin asignaciones). */
  assignedGroups(ctx: RequestContext): number[] | null {
    if (ctx.user.Perfil !== PROFILES.TEACHER || !ctx.user.IdPA) return null;
    const rows = this.db.all<{ IdGr: number }>('SELECT IdGr FROM AsignacionGrupo WHERE IdPA = ?', ctx.user.IdPA);
    return rows.length ? rows.map((r) => r.IdGr) : null;
  }

  // --- Grupos ---
  listGroups(ctx: RequestContext): Grupo[] {
    const assigned = this.assignedGroups(ctx);
    if (assigned) {
      const placeholders = assigned.map(() => '?').join(',');
      return this.db.all<Grupo>(
        `SELECT * FROM Grupo WHERE IdC = ? AND IdGr IN (${placeholders}) ORDER BY Curso, Etiqueta`,
        ctx.user.IdC,
        ...assigned,
      );
    }
    return this.db.all<Grupo>('SELECT * FROM Grupo WHERE IdC = ? ORDER BY Curso, Etiqueta', ctx.user.IdC);
  }

  // --- Escolares ---
  toDto(i: Individuo) {
    const d = this.identity.personData(i.IdI);
    return {
      idI: i.IdI,
      idGr: i.IdGr,
      baja: !!i.FechaBaja,
      nombre: d?.nombre,
      apellido1: d?.apellido1,
      apellido2: d?.apellido2,
      nif: d?.nif ?? null,
      fechaNac: d?.fechaNac,
      genero: d?.genero,
      sexo: d?.sexo,
    };
  }

  list(ctx: RequestContext, grupo?: number) {
    const assigned = this.assignedGroups(ctx);
    let students: Individuo[];
    if (grupo) {
      if (assigned && !assigned.includes(grupo)) return [];
      students = this.db.all<Individuo>('SELECT * FROM Individuo WHERE IdC = ? AND IdGr = ? ORDER BY IdI', ctx.user.IdC, grupo);
    } else if (assigned) {
      const placeholders = assigned.map(() => '?').join(',');
      students = this.db.all<Individuo>(
        `SELECT * FROM Individuo WHERE IdC = ? AND IdGr IN (${placeholders}) ORDER BY IdI`,
        ctx.user.IdC,
        ...assigned,
      );
    } else {
      students = this.db.all<Individuo>('SELECT * FROM Individuo WHERE IdC = ? ORDER BY IdI', ctx.user.IdC);
    }
    this.audit.log(ctx, 'listar', 'Individuo', null, { grupo: grupo ?? null });
    return students.map((i) => this.toDto(i));
  }

  listForFieldWork(ctx: RequestContext) {
    const assigned = this.assignedGroups(ctx);
    let rows: Individuo[];
    if (assigned) {
      const placeholders = assigned.map(() => '?').join(',');
      rows = this.db.all<Individuo>(
        `SELECT * FROM Individuo WHERE IdC = ? AND FechaBaja IS NULL AND IdGr IN (${placeholders}) ORDER BY IdI`,
        ctx.user.IdC,
        ...assigned,
      );
    } else {
      rows = this.db.all<Individuo>('SELECT * FROM Individuo WHERE IdC = ? AND FechaBaja IS NULL ORDER BY IdI', ctx.user.IdC);
    }
    return rows.map((i) => {
      const d = this.identity.personData(i.IdI);
      return { idI: i.IdI, idGr: i.IdGr, nombre: [d?.nombre, d?.apellido1].filter(Boolean).join(' ') };
    });
  }

  create(ctx: RequestContext, dto: CreateStudentDto): { status: 200 | 201; body: Record<string, unknown> } {
    const errores: Record<string, string> = {};
    if (!isValidDate(dto.fechaNac) || dto.fechaNac > today()) errores.fechaNac = 'Fecha no válida';
    else {
      const age = ageOn(dto.fechaNac, today());
      if (age < MIN_STUDENT_AGE || age > MAX_STUDENT_AGE)
        errores.fechaNac = `La edad debe estar entre ${MIN_STUDENT_AGE} y ${MAX_STUDENT_AGE} años`;
    }
    const group = this.db.get<Grupo>('SELECT * FROM Grupo WHERE IdGr = ? AND IdC = ?', dto.idGr, ctx.user.IdC as number);
    if (!group) errores.idGr = 'Grupo no válido';
    if (Object.keys(errores).length) throw new BadRequestException({ error: 'Datos no válidos', errores });

    const duplicate = this.identity.findDuplicate(dto);
    if (duplicate && dto.duplicado !== 'otra') {
      if (dto.duplicado === 'misma') return { status: 200, body: { idI: duplicate, reutilizado: true } };
      const existing = this.db.get<Individuo>('SELECT * FROM Individuo WHERE IdI = ?', duplicate) as Individuo;
      throw new ConflictException({ error: 'Posible duplicado', duplicadoDe: duplicate, escolar: this.toDto(existing) });
    }

    const timestamp = now();
    const idI = this.db.transaction(() => {
      const id = this.db.run('INSERT INTO Individuo (IdC, IdGr) VALUES (?,?)', ctx.user.IdC as number, dto.idGr).lastInsertRowid;
      this.identity.register(id, { ...dto, idG: this.identity.genderId(dto.sexo) });
      this.db.run('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)', id, ctx.user.IdC as number, dto.idGr, timestamp);
      return id;
    });
    this.audit.log(ctx, 'crear', 'Individuo', idI);
    return { status: 201, body: { idI } };
  }

  changeGroup(ctx: RequestContext, idI: number, dto: ChangeGroupDto) {
    const student = this.db.get<Individuo>('SELECT * FROM Individuo WHERE IdI = ? AND IdC = ?', idI, ctx.user.IdC as number);
    if (!student) throw new NotFoundException({ error: 'No existe' });
    const group = this.db.get<Grupo>('SELECT * FROM Grupo WHERE IdGr = ? AND IdC = ?', dto.idGr, ctx.user.IdC as number);
    if (!group) throw new BadRequestException({ error: 'Grupo no válido' });
    if (student.IdGr === dto.idGr) throw new BadRequestException({ error: 'El escolar ya pertenece a ese grupo' });

    const timestamp = now();
    this.db.transaction(() => {
      this.db.run('UPDATE Matricula SET FechaBaja = ? WHERE IdI = ? AND FechaBaja IS NULL', timestamp, idI);
      this.db.run('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)', idI, ctx.user.IdC as number, dto.idGr, timestamp);
      this.db.run('UPDATE Individuo SET IdGr = ? WHERE IdI = ?', dto.idGr, idI);
    });
    this.audit.log(ctx, 'cambiar_grupo', 'Individuo', idI, { grupoAnterior: student.IdGr, grupoNuevo: dto.idGr });
    return { ok: true };
  }

  transfer(ctx: RequestContext, idI: number, dto: TransferDto) {
    const student = this.db.get<Individuo>('SELECT * FROM Individuo WHERE IdI = ? AND IdC = ?', idI, ctx.user.IdC as number);
    if (!student) throw new NotFoundException({ error: 'No existe' });
    const destCenter = this.db.get<{ IdC: number }>('SELECT IdC FROM Centro WHERE IdC = ? AND FechaBaja IS NULL', dto.idC);
    if (!destCenter) throw new BadRequestException({ error: 'Centro de destino no válido' });
    const destGroup = this.db.get<Grupo>('SELECT * FROM Grupo WHERE IdGr = ? AND IdC = ?', dto.idGr, dto.idC);
    if (!destGroup) throw new BadRequestException({ error: 'Grupo de destino no válido' });

    const timestamp = now();
    this.db.transaction(() => {
      this.db.run('UPDATE Matricula SET FechaBaja = ? WHERE IdI = ? AND FechaBaja IS NULL', timestamp, idI);
      this.db.run('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)', idI, dto.idC, dto.idGr, timestamp);
      this.db.run('UPDATE Individuo SET IdC = ?, IdGr = ? WHERE IdI = ?', dto.idC, dto.idGr, idI);
    });
    this.audit.log(ctx, 'transferir', 'Individuo', idI, { centroAnterior: student.IdC, centroNuevo: dto.idC });
    return { ok: true };
  }

  enrollmentHistory(ctx: RequestContext, idI: number) {
    if (!this.db.get('SELECT 1 FROM Individuo WHERE IdI = ? AND IdC = ?', idI, ctx.user.IdC as number))
      throw new NotFoundException({ error: 'No existe' });
    return this.db.all<Matricula & { Curso: string; Etiqueta: string; CursoEscolar: string; Centro: string }>(
      `SELECT m.*, g.Curso, g.Etiqueta, g.CursoEscolar, c.Nombre AS Centro
       FROM Matricula m JOIN Grupo g USING (IdGr) JOIN Centro c ON c.IdC = m.IdC
       WHERE m.IdI = ? ORDER BY m.FechaAlta`,
      idI,
    );
  }

  deactivate(ctx: RequestContext, id: number) {
    const timestamp = now();
    const r = this.db.run('UPDATE Individuo SET FechaBaja = ? WHERE IdI = ? AND IdC = ?', timestamp, id, ctx.user.IdC as number);
    if (!r.changes) throw new NotFoundException({ error: 'No existe' });
    this.db.run('UPDATE Matricula SET FechaBaja = ? WHERE IdI = ? AND FechaBaja IS NULL', timestamp, id);
    this.audit.log(ctx, 'baja', 'Individuo', id);
    return { ok: true };
  }

  // --- Familias ---
  createFamilyCode(ctx: RequestContext, idI: number) {
    if (!this.db.get('SELECT 1 FROM Individuo WHERE IdI = ? AND IdC = ?', idI, ctx.user.IdC as number))
      throw new NotFoundException({ error: 'No existe' });
    const codigo = crypto.randomBytes(4).toString('hex').toUpperCase();
    this.db.run('INSERT INTO VinculoFamilia (IdI, CodigoHash, FechaAlta) VALUES (?,?,?)', idI, this.identity.hash(codigo), now());
    this.audit.log(ctx, 'crear', 'VinculoFamilia', idI);
    return { codigo };
  }

  /**
   * Alta de una familia con el código que le da el centro: crea la cuenta y la vincula al escolar en un solo paso.
   * Devuelve el IdU creado; quien llama abre la sesión.
   */
  registerFamily(dto: RegisterFamilyDto, ip?: string): number {
    const link = this.db.get<VinculoFamilia & { IdC: number }>(
      'SELECT v.*, i.IdC FROM VinculoFamilia v JOIN Individuo i ON i.IdI = v.IdI WHERE v.CodigoHash = ? AND v.IdU IS NULL',
      this.identity.hash(dto.codigo.trim().toUpperCase()),
    );
    if (!link) throw new NotFoundException({ error: 'Código no válido o ya utilizado. Pide uno nuevo al centro.' });

    const idU = this.db.transaction(() => {
      const id = this.auth.createUser({
        perfil: PROFILES.FAMILY,
        correo: dto.correo,
        nombre: dto.nombre,
        contrasena: dto.contrasena,
        idC: link.IdC,
      });
      this.db.run('UPDATE VinculoFamilia SET IdU = ? WHERE IdV = ?', id, link.IdV);
      return id;
    });
    const user = this.db.get<Usuario>('SELECT * FROM Usuario WHERE IdU = ?', idU) as Usuario;
    this.audit.log({ user, ip }, 'registro_familia', 'VinculoFamilia', link.IdV);
    return idU;
  }

  linkFamily(ctx: RequestContext, codigo: string) {
    const link = this.db.get<VinculoFamilia>(
      'SELECT * FROM VinculoFamilia WHERE CodigoHash = ? AND IdU IS NULL',
      this.identity.hash(codigo.trim().toUpperCase()),
    );
    if (!link) throw new NotFoundException({ error: 'Código no válido o ya utilizado' });
    this.db.run('UPDATE VinculoFamilia SET IdU = ? WHERE IdV = ?', ctx.user.IdU, link.IdV);
    this.audit.log(ctx, 'vincular', 'VinculoFamilia', link.IdV);
    return { ok: true };
  }

  familyStudents(ctx: RequestContext) {
    return this.db
      .all<{ IdI: number }>('SELECT IdI FROM VinculoFamilia WHERE IdU = ?', ctx.user.IdU)
      .map((v) => ({ idI: v.IdI, nombre: this.identity.fullName(v.IdI) }));
  }
}
