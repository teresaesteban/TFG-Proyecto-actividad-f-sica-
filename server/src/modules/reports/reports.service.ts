import { calcular, Franja, franja, imc } from '@arafit/motor';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContext } from '@/common/request-context';
import { isValidDate } from '@/common/utils/dates';
import { K_ANONYMITY, PROFILES } from '@/constants/profiles';
import { AuditService } from '../audit/audit.service';
import { CalculationService } from '../calculation/calculation.service';
import { DatabaseService } from '../database/database.service';
import { Actividad, Grupo, Individuo, Matricula, ReferenciaVersion, Registro, ResultadoCalculo } from '../database/types';
import { IdentityService } from '../identity/identity.service';
import { EnrollmentRecord, GroupReport, GroupTestReport, IndividualReport, TestReport } from './dto';

const MESSAGES: Record<Franja, string> = {
  baja: 'Hay margen para seguir mejorando: cada entrenamiento cuenta.',
  central: 'Estás en la zona central para tu edad. ¡Sigue así!',
  alta: '¡Buen trabajo! Estás en una franja alta para tu edad.',
};
// Medidas corporales (peso, talla, cintura, IMC): un percentil alto no es "mejor", así que el mensaje es neutro.
const BODY_MESSAGES: Record<Franja, string> = {
  baja: 'Tu valor está por debajo de la zona central para tu edad. Si tienes dudas, coméntalo con tu familia o tu profesorado.',
  central: 'Tu valor está en la zona central para tu edad.',
  alta: 'Tu valor está por encima de la zona central para tu edad. Si tienes dudas, coméntalo con tu familia o tu profesorado.',
};
const NO_REFERENCE = 'No se puede calcular la posición: no hay referencia para su edad o sexo.';
const messageFor = (band: Franja | null, higherIsBetter: boolean): string =>
  band ? (higherIsBetter ? MESSAGES : BODY_MESSAGES)[band] : NO_REFERENCE;

@Injectable()
export class ReportsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
    private readonly calculation: CalculationService,
    private readonly audit: AuditService,
  ) {}

  private canView(user: RequestContext['user'], idI: number): boolean {
    if (user.Perfil === PROFILES.FAMILY) return !!this.db.get('SELECT 1 FROM VinculoFamilia WHERE IdI = ? AND IdU = ?', idI, user.IdU);
    if (user.Perfil === PROFILES.PRINCIPAL || user.Perfil === PROFILES.TEACHER) {
      return !!this.db.get('SELECT 1 FROM Individuo WHERE IdI = ? AND IdC = ?', idI, user.IdC as number);
    }
    return false;
  }

  /** Informe individual con control de acceso y auditoría (CU07). */
  individualFor(ctx: RequestContext, idI: number, fecha: string | undefined, action: string): IndividualReport {
    if (fecha && !isValidDate(fecha)) throw new BadRequestException({ error: 'Fecha de informe no válida (usa AAAA-MM-DD)' });
    if (!this.canView(ctx.user, idI)) throw new ForbiddenException({ error: 'No tienes acceso a este informe' });
    const report = this.buildIndividual(idI, fecha);
    if (!report) throw new NotFoundException({ error: 'No existe' });
    this.audit.log(ctx, action, 'Individuo', idI);
    return report;
  }

  private resultFor(record: Registro, ref: ReferenciaVersion | undefined): ResultadoCalculo | null {
    if (!ref) return null;
    const sql = 'SELECT Z, Percentil FROM Resultado WHERE IdR = ? AND IdRef = ?';
    let result = this.db.get<ResultadoCalculo>(sql, record.IdR, ref.IdRef);
    if (!result) {
      this.calculation.calculateRecord(record, ref.IdRef);
      result = this.db.get<ResultadoCalculo>(sql, record.IdR, ref.IdRef);
    }
    return result?.Percentil == null ? null : result;
  }

  private latest(idI: number, idA: number, until: string): Registro | undefined {
    return this.db.get<Registro>(
      'SELECT * FROM Registro WHERE IdI = ? AND IdA = ? AND Valida = 1 AND FechaLectura <= ? ORDER BY FechaLectura DESC, IdR DESC LIMIT 1',
      idI,
      idA,
      until,
    );
  }

  buildIndividual(idI: number, fecha?: string): IndividualReport | null {
    const student = this.db.get<Individuo & { Curso: string | null; Etiqueta: string | null; Centro: string }>(
      'SELECT i.*, g.Curso, g.Etiqueta, c.Nombre AS Centro FROM Individuo i LEFT JOIN Grupo g USING (IdGr) JOIN Centro c ON c.IdC = i.IdC WHERE IdI = ?',
      idI,
    );
    if (!student) return null;

    const ref = this.calculation.activeReference();
    const fechas = this.db
      .all<{ f: string }>('SELECT DISTINCT FechaLectura AS f FROM Registro WHERE IdI = ? AND Valida = 1 ORDER BY f DESC', idI)
      .map((x) => x.f);
    const reportDate = fecha || fechas[0] || null;
    const pruebas: TestReport[] = [];

    if (reportDate) {
      const activities = this.db.all<Actividad>('SELECT * FROM Actividad WHERE FechaBaja IS NULL ORDER BY IdA');
      const byKey = Object.fromEntries(activities.map((a) => [a.Clave, a]));

      for (const a of activities.filter((x) => !x.Derivada)) {
        const record = this.latest(idI, a.IdA, reportDate);
        if (!record) continue;
        const result = this.resultFor(record, ref);
        const history = this.db
          .all<Registro>(
            'SELECT * FROM Registro WHERE IdI = ? AND IdA = ? AND Valida = 1 AND FechaLectura <= ? ORDER BY FechaLectura',
            idI,
            a.IdA,
            reportDate,
          )
          .map((h) => ({ fecha: h.FechaLectura, valor: h.Lectura, percentil: this.resultFor(h, ref)?.Percentil ?? null }));
        const band = franja(result?.Percentil);
        pruebas.push({
          clave: a.Clave,
          nombre: a.Nombre,
          unidad: a.Unidad,
          valor: record.Lectura,
          fechaLectura: record.FechaLectura,
          percentil: result?.Percentil ?? null,
          z: result?.Z ?? null,
          franja: band,
          mensaje: messageFor(band, !!a.MejorSiMayor),
          historico: history,
          fueraDeRango: !!record.FueraDeRango,
        });
      }

      const weight = byKey.peso && this.latest(idI, byKey.peso.IdA, reportDate);
      const height = byKey.talla && this.latest(idI, byKey.talla.IdA, reportDate);
      if (weight && height && byKey.imc && ref) {
        const value = imc(weight.Lectura, height.Lectura);
        const ageSex = this.identity.ageAndSex(idI, reportDate);
        const r =
          value != null && ageSex
            ? calcular({
                valor: value,
                edad: ageSex.edad,
                sexo: ageSex.sexo,
                valores: this.calculation.referenceValues(ref.IdRef, byKey.imc.IdA),
              })
            : null;
        const band = franja(r?.percentil);
        pruebas.unshift({
          clave: 'imc',
          nombre: 'IMC',
          unidad: 'kg/m²',
          valor: value,
          fechaLectura: reportDate,
          percentil: r?.percentil ?? null,
          z: r?.z ?? null,
          franja: band,
          mensaje: messageFor(band, !!byKey.imc.MejorSiMayor),
          historico: [],
        });
      }
    }

    const historialAcademico: EnrollmentRecord[] = this.db
      .all<Matricula & { Curso: string; Etiqueta: string; CursoEscolar: string; Centro: string }>(
        `SELECT m.*, g.Curso, g.Etiqueta, g.CursoEscolar, c.Nombre AS Centro
         FROM Matricula m JOIN Grupo g USING (IdGr) JOIN Centro c ON c.IdC = m.IdC
         WHERE m.IdI = ? ORDER BY m.FechaAlta`,
        idI,
      )
      .map((m) => ({
        centro: m.Centro,
        grupo: `${m.Curso} ${m.Etiqueta}`,
        cursoEscolar: m.CursoEscolar,
        fechaAlta: m.FechaAlta,
        fechaBaja: m.FechaBaja,
      }));

    return {
      idI,
      escolar: this.identity.fullName(idI),
      centro: student.Centro,
      grupo: student.Curso ? `${student.Curso} ${student.Etiqueta}` : null,
      fecha: reportDate,
      fechas,
      referencia: ref ? { nombre: ref.Nombre, version: ref.Version, fuente: ref.Fuente } : null,
      pruebas,
      historialAcademico,
    };
  }

  /** Informe de aula con k-anonimato (CU08): oculta las pruebas con menos de K escolares medidos. */
  group(ctx: RequestContext, idGr: number): GroupReport {
    const g = this.db.get<Grupo>('SELECT * FROM Grupo WHERE IdGr = ? AND IdC = ?', idGr, ctx.user.IdC as number);
    if (!g) throw new NotFoundException({ error: 'No existe' });
    const ref = this.calculation.activeReference();

    const pruebas = this.db
      .all<Actividad>('SELECT * FROM Actividad WHERE Derivada = 0 AND FechaBaja IS NULL ORDER BY IdA')
      .map((a): GroupTestReport => {
        const rows = this.db.all<{ IdI: number; Lectura: number; Percentil: number | null }>(
          `SELECT r.IdI, r.Lectura, res.Percentil FROM Registro r JOIN Individuo i USING (IdI)
         LEFT JOIN Resultado res ON res.IdR = r.IdR AND res.IdRef = ?
         WHERE i.IdGr = ? AND r.IdA = ? AND r.Valida = 1
           AND r.FechaLectura = (SELECT MAX(FechaLectura) FROM Registro x WHERE x.IdI = r.IdI AND x.IdA = r.IdA AND x.Valida = 1)`,
          ref?.IdRef ?? 0,
          g.IdGr,
          a.IdA,
        );
        const n = rows.length;
        const base = { clave: a.Clave, nombre: a.Nombre, unidad: a.Unidad, n };
        if (n < K_ANONYMITY) return { ...base, oculto: true };

        const values = rows.map((f) => f.Lectura).sort((x, y) => x - y);
        const franjas = { baja: 0, central: 0, alta: 0, sinReferencia: 0 };
        for (const f of rows) franjas[franja(f.Percentil) ?? 'sinReferencia']++;
        return {
          ...base,
          oculto: false,
          mediana: values[Math.floor(n / 2)],
          media: +(values.reduce((s, x) => s + x, 0) / n).toFixed(1),
          franjas,
        };
      });

    this.audit.log(ctx, 'leer_informe_aula', 'Grupo', g.IdGr);
    return { grupo: `${g.Curso} ${g.Etiqueta}`, kAnonimato: K_ANONYMITY, pruebas };
  }
}
