import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { now } from '@/common/utils/dates';
import { AuditService } from '../audit/audit.service';
import { CalculationService } from '../calculation/calculation.service';
import { DatabaseService } from '../database/database.service';
import { Actividad, Individuo, Registro, SqlValue } from '../database/types';
import { IdentityService } from '../identity/identity.service';
import { ageError, MAX_BATCH, measurementError, toNumber } from '../records/measurement-rules';
import { ExportQueryDto, ImportRow } from './dto';

type Row = Record<string, SqlValue>;

const splitList = (value?: string): string[] => (value ?? '').split(',').filter(Boolean);

type CsvStyle = { separator: string; decimalComma: boolean; bom: boolean };
/** Estándar (RFC 4180): lo leen R, SPSS, Python o LibreOffice sin configurar nada. */
const STANDARD_CSV: CsvStyle = { separator: ',', decimalComma: false, bom: false };
/** Excel en español: separa columnas con ";", usa coma decimal y necesita la marca UTF-8 (BOM) para las tildes. */
const EXCEL_CSV: CsvStyle = { separator: ';', decimalComma: true, bom: true };

function toCsv(rows: Row[], style: CsvStyle): string {
  const columns = Object.keys(rows[0]);
  const cell = (value: SqlValue | undefined): string => {
    if (value === null || value === undefined) return '';
    let text = typeof value === 'number' && style.decimalComma ? String(value).replace('.', ',') : String(value);
    if (text.includes(style.separator) || /["\r\n]/.test(text)) text = `"${text.replaceAll('"', '""')}"`;
    return text;
  };
  const lines = [columns.join(style.separator), ...rows.map((row) => columns.map((c) => cell(row[c])).join(style.separator))];
  return (style.bom ? '﻿' : '') + lines.join('\r\n');
}

@Injectable()
export class ExportService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly calculation: CalculationService,
    private readonly identity: IdentityService,
  ) {}

  /** Exportación pseudonimizada (CU09): nunca incluye NIF, nombre ni fecha de nacimiento. */
  run(ctx: RequestContext, query: ExportQueryDto): { count: number } | { format: 'json'; rows: Row[] } | { format: 'csv'; csv: string } {
    const format = query.formato === 'json' ? 'json' : 'csv';
    const conditions = ['r.Valida = 1'];
    const params: SqlValue[] = [];
    const centros = splitList(query.centros);
    const pruebas = splitList(query.pruebas);

    if (centros.length) {
      conditions.push(`c.IdC IN (${centros.map(() => '?').join(',')})`);
      params.push(...centros);
    }
    if (pruebas.length) {
      conditions.push(`a.Clave IN (${pruebas.map(() => '?').join(',')})`);
      params.push(...pruebas);
    }
    if (query.curso) {
      conditions.push('g.CursoEscolar = ?');
      params.push(query.curso);
    }

    const ref = this.calculation.activeReference();
    const rows = this.db.all<Row>(
      `SELECT r.IdI AS idI, r.SexoReferencia AS sexo, r.EdadAnios AS edadExacta, c.CodigoCentro AS codigoCentro, a.Clave AS prueba,
         r.Lectura AS valor, r.FechaLectura AS fecha, res.Z AS z, res.Percentil AS percentil, rv.Version AS versionReferencia
       FROM Registro r JOIN Actividad a USING (IdA) JOIN Individuo i USING (IdI) JOIN Centro c ON c.IdC = i.IdC LEFT JOIN Grupo g ON g.IdGr = i.IdGr
       LEFT JOIN Resultado res ON res.IdR = r.IdR AND res.IdRef = ? LEFT JOIN ReferenciaVersion rv ON rv.IdRef = res.IdRef
       WHERE ${conditions.join(' AND ')} ORDER BY r.IdI, a.IdA, r.FechaLectura`,
      ref?.IdRef ?? 0,
      ...params,
    );

    // El recuento se pide cada vez que cambia un filtro: no es una exportación y no se audita.
    if (query.contar === '1') return { count: rows.length };
    if (!rows.length) throw new NotFoundException({ error: 'La selección no devuelve registros' });
    this.audit.log(ctx, 'exportar', 'Registro', null, {
      formato: query.formato ?? 'csv',
      centros,
      pruebas,
      curso: query.curso ?? null,
      filas: rows.length,
    });

    if (format === 'json') return { format, rows };
    return { format, csv: toCsv(rows, query.formato === 'excel' ? EXCEL_CSV : STANDARD_CSV) };
  }

  /**
   * Importa mediciones (CU10). Solo Administración. Cada fila se valida por separado y se informa del motivo de
   * rechazo con su línea. Con `simular` se comprueba todo sin guardar nada (vista previa).
   */
  import(ctx: RequestContext, rows: ImportRow[], { simular = false } = {}): ImportResult {
    if (!rows.length) throw new BadRequestException({ error: 'El fichero no tiene filas de datos' });
    if (rows.length > MAX_BATCH) throw new BadRequestException({ error: `Como máximo ${MAX_BATCH} filas por importación` });

    const ref = this.calculation.activeReference();
    const activities = Object.fromEntries(
      this.db.all<Actividad>('SELECT * FROM Actividad WHERE FechaBaja IS NULL').map((a) => [a.Clave, a]),
    );
    let importados = 0;
    let fueraDeRango = 0;
    const rechazados: { linea: number; error: string }[] = [];
    const seen = new Map<string, number>();

    const importRow = (row: ImportRow, i: number) => {
      const linea = row.linea ?? i + 1;
      const reject = (error: string) => rechazados.push({ linea, error });

      const invalid = measurementError({ lectura: row.valor, fecha: row.fecha, observacion: row.observacion || undefined });
      if (invalid) return reject(invalid);
      const idI = Number(row.idI);
      if (!Number.isInteger(idI) || idI <= 0) return reject(`Identificador de escolar no válido: ${String(row.idI ?? '(vacío)')}`);

      const activity = activities[String(row.prueba ?? '').trim()];
      if (!activity) return reject(`Prueba desconocida: ${String(row.prueba ?? '(vacía)')} (usa la clave del catálogo, p. ej. salto)`);
      if (activity.Derivada) return reject(`${activity.Nombre} se calcula sola: no se importa`);

      const student = this.db.get<Individuo>('SELECT * FROM Individuo WHERE IdI = ? AND FechaBaja IS NULL', idI);
      if (!student) return reject(`Escolar ${idI} no encontrado o dado de baja`);

      const ageSex = this.identity.ageAndSex(student.IdI, row.fecha);
      const badAge = ageError(ageSex?.edad, row.fecha);
      if (badAge) return reject(badAge);

      const key = `${idI}|${activity.IdA}|${row.fecha}`;
      const previous = seen.get(key);
      if (previous) return reject(`Repetida: la línea ${previous} ya trae ${activity.Clave} de ese escolar en esa fecha`);
      seen.set(key, linea);
      if (this.db.get('SELECT 1 FROM Registro WHERE IdI = ? AND IdA = ? AND FechaLectura = ? AND Valida = 1', idI, activity.IdA, row.fecha))
        return reject(`Ya existe una medición de ${activity.Clave} de ese escolar el ${row.fecha}`);

      const lectura = toNumber(row.valor);
      const outOfRange = this.calculation.isOutOfRange(activity, lectura) ? 1 : 0;
      fueraDeRango += outOfRange;
      importados++;
      if (simular) return;

      const idR = this.db.run(
        `INSERT INTO Registro (IdI, IdA, IdPA, Lectura, FechaLectura, FechaAlta, EdadAnios, SexoReferencia, FueraDeRango, IdCliente, Valida, Observacion)
         VALUES (?,?,?,?,?,?,?,?,?,?,1,?)`,
        student.IdI,
        activity.IdA,
        ctx.user.IdPA ?? ctx.user.IdU,
        lectura,
        row.fecha,
        now(),
        ageSex?.edad ?? null,
        ageSex?.sexo ?? null,
        outOfRange,
        `import-${randomUUID()}`,
        row.observacion || null,
      ).lastInsertRowid;
      if (ref && ageSex) {
        this.calculation.calculateRecord(this.db.get<Registro>('SELECT * FROM Registro WHERE IdR = ?', idR) as Registro, ref.IdRef);
      }
    };

    this.db.transaction(() => rows.forEach(importRow));
    if (!simular) this.audit.log(ctx, 'importar', 'Registro', null, { importados, rechazados: rechazados.length });
    return { simulado: simular, importados, fueraDeRango, rechazados };
  }

  /**
   * Lee un CSV de mediciones. Cabeceras obligatorias: idI, prueba, valor, fecha (observacion opcional), en cualquier orden.
   * Admite el CSV de Excel en español (";" y coma decimal), la marca UTF-8 (BOM), saltos de línea de Windows y comillas.
   */
  parseCsv(text: string): ImportRow[] {
    const lines = text.replace(/^﻿/, '').split(/\r?\n/);
    const headerLine = lines[0] ?? '';
    const separator = (headerLine.match(/;/g)?.length ?? 0) > (headerLine.match(/,/g)?.length ?? 0) ? ';' : ',';
    const headers = splitCsvLine(headerLine, separator).map((h) => h.trim().toLowerCase());
    const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c.toLowerCase()));
    if (missing.length) {
      throw new BadRequestException({
        error: `Faltan columnas en la primera línea: ${missing.join(', ')}. Deben ser: ${REQUIRED_COLUMNS.join(', ')} (y opcionalmente observacion)`,
      });
    }
    const col = (name: string) => headers.indexOf(name);
    const rows: ImportRow[] = [];
    lines.forEach((line, index) => {
      if (index === 0 || !line.trim()) return;
      const cells = splitCsvLine(line, separator).map((c) => c.trim());
      rows.push({
        linea: index + 1,
        idI: Number(cells[col('idi')]),
        prueba: cells[col('prueba')] ?? '',
        valor: cells[col('valor')] ?? '',
        fecha: cells[col('fecha')] ?? '',
        observacion: col('observacion') >= 0 ? cells[col('observacion')] || undefined : undefined,
      });
    });
    return rows;
  }
}

type ImportResult = { simulado: boolean; importados: number; fueraDeRango: number; rechazados: { linea: number; error: string }[] };

const REQUIRED_COLUMNS = ['idI', 'prueba', 'valor', 'fecha'];

/** Separa una línea CSV respetando comillas ("a;b" es una sola celda y "" es una comilla). */
function splitCsvLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else current += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === separator) {
      cells.push(current);
      current = '';
    } else current += ch;
  }
  cells.push(current);
  return cells;
}
