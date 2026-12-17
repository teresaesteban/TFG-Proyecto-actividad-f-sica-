import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { now } from '@/common/utils/dates';
import { AuditService } from '../audit/audit.service';
import { DatabaseService } from '../database/database.service';
import { Actividad } from '../database/types';
import { CreateActivityDto, UpdateActivityDto } from './dto';

type Ranges = { valorMin?: number | null; valorMax?: number | null; alertaMin?: number | null; alertaMax?: number | null };

const isSet = (v?: number | null): v is number => v !== null && v !== undefined;

/** Mínimo < máximo y umbrales de alerta dentro del rango válido. Lanza 400 con el error de cada campo. */
function checkRanges(r: Ranges) {
  const errores: Record<string, string> = {};
  if (isSet(r.valorMin) && isSet(r.valorMax) && r.valorMin >= r.valorMax) {
    errores.valorMax = 'El valor máximo debe ser mayor que el mínimo';
  }
  if (isSet(r.alertaMin) && isSet(r.alertaMax) && r.alertaMin >= r.alertaMax) {
    errores.alertaMax = 'La alerta máxima debe ser mayor que la mínima';
  }
  if (isSet(r.alertaMin) && isSet(r.valorMin) && r.alertaMin < r.valorMin) {
    errores.alertaMin = 'La alerta mínima debe estar dentro del rango válido';
  }
  if (isSet(r.alertaMax) && isSet(r.valorMax) && r.alertaMax > r.valorMax) {
    errores.alertaMax = 'La alerta máxima debe estar dentro del rango válido';
  }
  const messages = Object.values(errores);
  if (messages.length) {
    throw new BadRequestException({ error: messages.length === 1 ? messages[0] : 'Revisa los rangos de la prueba', errores });
  }
}

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  list(): Actividad[] {
    return this.db.all<Actividad>('SELECT * FROM Actividad WHERE FechaBaja IS NULL ORDER BY IdA');
  }

  /** Pruebas medibles en pista (excluye las derivadas, como el IMC). */
  listMeasurable(): Actividad[] {
    return this.db.all<Actividad>('SELECT * FROM Actividad WHERE FechaBaja IS NULL AND Derivada = 0 ORDER BY IdA');
  }

  create(ctx: RequestContext, dto: CreateActivityDto) {
    checkRanges(dto);
    if (this.db.get('SELECT 1 FROM Actividad WHERE Clave = ?', dto.clave)) {
      throw new ConflictException({
        error: 'Ya existe una prueba con esa clave',
        errores: { clave: 'Ya existe una prueba con esa clave' },
      });
    }
    const r = this.db.run(
      `INSERT INTO Actividad (Clave, Nombre, Descripcion, Unidad, ValorMin, ValorMax, AlertaMin, AlertaMax, Derivada, Nivel, FechaAlta)
       VALUES (?,?,?,?,?,?,?,?,0,?,?)`,
      dto.clave,
      dto.nombre,
      dto.descripcion ?? null,
      dto.unidad ?? null,
      dto.valorMin ?? null,
      dto.valorMax ?? null,
      dto.alertaMin ?? null,
      dto.alertaMax ?? null,
      dto.nivel ?? 'basico',
      now(),
    );
    this.audit.log(ctx, 'crear', 'Actividad', r.lastInsertRowid, dto);
    return { id: r.lastInsertRowid };
  }

  update(ctx: RequestContext, id: number, dto: UpdateActivityDto) {
    if (!this.db.get('SELECT 1 FROM Actividad WHERE IdA = ? AND FechaBaja IS NULL', id)) {
      throw new NotFoundException({ error: 'Prueba no encontrada' });
    }
    checkRanges(dto);
    this.db.run(
      `UPDATE Actividad SET Nombre = COALESCE(?, Nombre), Unidad = COALESCE(?, Unidad),
       ValorMin = ?, ValorMax = ?, AlertaMin = ?, AlertaMax = ?, Nivel = COALESCE(?, Nivel) WHERE IdA = ?`,
      dto.nombre ?? null,
      dto.unidad ?? null,
      dto.valorMin ?? null,
      dto.valorMax ?? null,
      dto.alertaMin ?? null,
      dto.alertaMax ?? null,
      dto.nivel ?? null,
      id,
    );
    this.audit.log(ctx, 'modificar', 'Actividad', id, dto);
    return { ok: true };
  }
}
