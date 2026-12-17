import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { now } from '@/common/utils/dates';
import { AuditService } from '../audit/audit.service';
import { DatabaseService } from '../database/database.service';
import { Proyecto, ProyectoCentro, ProyectoInvestigador } from '../database/types';
import { AssignCentersDto, AssignResearchersDto, CreateProjectDto, UpdateProjectDto } from './dto';

/** La fecha de fin, si se indica, no puede ser anterior a la de inicio. */
function checkDates(inicio: string, fin?: string | null) {
  if (fin && fin < inicio) {
    const error = 'La fecha de fin no puede ser anterior a la de inicio';
    throw new BadRequestException({ error, errores: { fechaFin: error } });
  }
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.db.all<Proyecto>('SELECT * FROM Proyecto WHERE FechaBaja IS NULL ORDER BY FechaInicio DESC');
  }

  get(id: number) {
    const project = this.db.get<Proyecto>('SELECT * FROM Proyecto WHERE IdP = ?', id);
    if (!project) throw new NotFoundException({ error: 'Proyecto no encontrado' });
    const centros = this.db.all<ProyectoCentro & { Nombre: string; CodigoCentro: string }>(
      `SELECT pc.*, c.Nombre, c.CodigoCentro FROM ProyectoCentro pc JOIN Centro c USING (IdC) WHERE pc.IdP = ?`,
      id,
    );
    const investigadores = this.db.all<ProyectoInvestigador & { Nombre: string; Correo: string }>(
      `SELECT pi.*, u.Nombre, u.Correo FROM ProyectoInvestigador pi JOIN Usuario u USING (IdU) WHERE pi.IdP = ?`,
      id,
    );
    return { ...project, centros, investigadores };
  }

  create(ctx: RequestContext, dto: CreateProjectDto) {
    checkDates(dto.fechaInicio, dto.fechaFin);
    const timestamp = now();
    const idP = this.db.run(
      'INSERT INTO Proyecto (Nombre, Descripcion, FechaInicio, FechaFin, FechaAlta) VALUES (?,?,?,?,?)',
      dto.nombre,
      dto.descripcion ?? null,
      dto.fechaInicio,
      dto.fechaFin ?? null,
      timestamp,
    ).lastInsertRowid;
    this.audit.log(ctx, 'crear', 'Proyecto', idP);
    return { idP };
  }

  update(ctx: RequestContext, id: number, dto: UpdateProjectDto) {
    const project = this.db.get<Proyecto>('SELECT * FROM Proyecto WHERE IdP = ? AND FechaBaja IS NULL', id);
    if (!project) throw new NotFoundException({ error: 'Proyecto no encontrado' });
    checkDates(dto.fechaInicio ?? project.FechaInicio, dto.fechaFin ?? project.FechaFin);
    this.db.run(
      'UPDATE Proyecto SET Nombre = ?, Descripcion = ?, FechaInicio = ?, FechaFin = ? WHERE IdP = ?',
      dto.nombre ?? project.Nombre,
      dto.descripcion ?? project.Descripcion,
      dto.fechaInicio ?? project.FechaInicio,
      dto.fechaFin ?? project.FechaFin,
      id,
    );
    this.audit.log(ctx, 'modificar', 'Proyecto', id);
    return { ok: true };
  }

  deactivate(ctx: RequestContext, id: number) {
    const r = this.db.run('UPDATE Proyecto SET FechaBaja = ? WHERE IdP = ? AND FechaBaja IS NULL', now(), id);
    if (!r.changes) throw new NotFoundException({ error: 'Proyecto no encontrado' });
    this.audit.log(ctx, 'baja', 'Proyecto', id);
    return { ok: true };
  }

  assignCenters(ctx: RequestContext, id: number, dto: AssignCentersDto) {
    if (!this.db.get('SELECT 1 FROM Proyecto WHERE IdP = ? AND FechaBaja IS NULL', id))
      throw new NotFoundException({ error: 'Proyecto no encontrado' });
    for (const idC of dto.centros) {
      if (!this.db.get('SELECT 1 FROM Centro WHERE IdC = ? AND FechaBaja IS NULL', idC))
        throw new BadRequestException({ error: `Centro ${idC} no válido` });
    }
    const timestamp = now();
    this.db.transaction(() => {
      this.db.run('DELETE FROM ProyectoCentro WHERE IdP = ?', id);
      for (const idC of dto.centros) {
        this.db.run('INSERT INTO ProyectoCentro (IdP, IdC, FechaAlta) VALUES (?,?,?)', id, idC, timestamp);
      }
    });
    this.audit.log(ctx, 'asignar_centros', 'Proyecto', id, { centros: dto.centros });
    return { ok: true };
  }

  assignResearchers(ctx: RequestContext, id: number, dto: AssignResearchersDto) {
    if (!this.db.get('SELECT 1 FROM Proyecto WHERE IdP = ? AND FechaBaja IS NULL', id))
      throw new NotFoundException({ error: 'Proyecto no encontrado' });
    for (const idU of dto.investigadores) {
      if (!this.db.get("SELECT 1 FROM Usuario WHERE IdU = ? AND FechaBaja IS NULL AND Perfil = 'investigacion'", idU))
        throw new BadRequestException({ error: `Investigador ${idU} no válido` });
    }
    const timestamp = now();
    this.db.transaction(() => {
      this.db.run('DELETE FROM ProyectoInvestigador WHERE IdP = ?', id);
      for (const idU of dto.investigadores) {
        this.db.run("INSERT INTO ProyectoInvestigador (IdP, IdU, Rol, FechaAlta) VALUES (?,?,'investigador',?)", id, idU, timestamp);
      }
    });
    this.audit.log(ctx, 'asignar_investigadores', 'Proyecto', id, { investigadores: dto.investigadores });
    return { ok: true };
  }
}
