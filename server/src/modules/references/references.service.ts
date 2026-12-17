import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { now } from '@/common/utils/dates';
import { AuditService } from '../audit/audit.service';
import { CalculationService } from '../calculation/calculation.service';
import { DatabaseService } from '../database/database.service';
import { CreateReferenceDto } from './dto';

@Injectable()
export class ReferencesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly calculation: CalculationService,
  ) {}

  list() {
    return this.db.all(
      'SELECT r.*, (SELECT COUNT(*) FROM ReferenciaValor v WHERE v.IdRef = r.IdRef) AS Filas FROM ReferenciaVersion r ORDER BY IdRef DESC',
    );
  }

  create(ctx: RequestContext, dto: CreateReferenceDto) {
    if (this.db.get('SELECT 1 FROM ReferenciaVersion WHERE Nombre = ? AND Version = ?', dto.nombre, dto.version)) {
      const error = `Ya existe la versión ${dto.version} de ${dto.nombre}`;
      throw new ConflictException({ error, errores: { version: error } });
    }
    const activities = new Set(this.db.all<{ IdA: number }>('SELECT IdA FROM Actividad WHERE FechaBaja IS NULL').map((a) => a.IdA));
    const seen = new Set<string>();
    dto.valores.forEach((v, i) => {
      if (!activities.has(v.idA)) throw new BadRequestException({ error: `Fila ${i + 1}: la prueba ${v.idA} no existe` });
      const key = `${v.idA}|${v.sexo}|${v.edad}`;
      if (seen.has(key))
        throw new BadRequestException({ error: `Fila ${i + 1}: repetida (prueba ${v.idA}, sexo ${v.sexo}, edad ${v.edad})` });
      seen.add(key);
    });
    const idRef = this.db.transaction(() => {
      const id = this.db.run(
        'INSERT INTO ReferenciaVersion (Nombre, Fuente, Version, FechaCarga, Activa) VALUES (?,?,?,?,0)',
        dto.nombre,
        dto.fuente ?? null,
        dto.version,
        now(),
      ).lastInsertRowid;
      const insert = this.db.datos.prepare('INSERT INTO ReferenciaValor (IdRef, IdA, Sexo, Edad, L, M, S) VALUES (?,?,?,?,?,?,?)');
      for (const v of dto.valores) insert.run(id, v.idA, v.sexo, v.edad, v.L, v.M, v.S);
      return id;
    });
    this.audit.log(ctx, 'cargar_referencia', 'ReferenciaVersion', idRef, {
      nombre: dto.nombre,
      version: dto.version,
      filas: dto.valores.length,
    });
    return { id: idRef };
  }

  /** Activa otra versión y recalcula todos los resultados sin tocar el dato bruto (RF-05). */
  activate(ctx: RequestContext, id: number) {
    if (!this.db.get('SELECT 1 FROM ReferenciaVersion WHERE IdRef = ?', id)) throw new NotFoundException({ error: 'No existe' });
    this.db.run('UPDATE ReferenciaVersion SET Activa = (IdRef = ?)', id);
    this.calculation.clearCache();
    const recalculados = this.calculation.recalculateAll(id);
    this.audit.log(ctx, 'activar_referencia', 'ReferenciaVersion', id, { recalculados });
    return { ok: true, recalculados };
  }
}
