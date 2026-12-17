import { Injectable } from '@nestjs/common';

import { now, today } from '@/common/utils/dates';
import { hashPassword } from '@/common/utils/password';
import { DEMO_PASSWORD_DEV, secret } from '@/constants/env';
import { CalculationService } from '../calculation/calculation.service';
import { DatabaseService } from '../database/database.service';
import { Actividad } from '../database/types';
import { IdentityService } from '../identity/identity.service';
import {
  ACTIVITIES,
  BASE_LMS,
  FAMILY_DEMO_CODE,
  FAMILY_SIGNUP_DEMO_CODE,
  FIRST_NAMES_F,
  FIRST_NAMES_M,
  LAST_NAMES,
  SEX_FACTOR,
  syntheticNif,
} from './seed.data';

type RefRow = { L: number; M: number; S: number; Edad: number };

/**
 * Datos 100 % SINTÉTICOS. La tabla de referencia es de demostración, no científica:
 * se sustituirá por la publicada (Ortega et al., 2023) cuando el equipo investigador la facilite.
 */
@Injectable()
export class SeedService {
  private seed = 42;

  constructor(
    private readonly db: DatabaseService,
    private readonly identity: IdentityService,
    private readonly calculation: CalculationService,
  ) {}

  // Generador pseudoaleatorio con semilla para que la demo sea reproducible.
  private rnd = () => {
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  };
  private gauss = () => Math.sqrt(-2 * Math.log(this.rnd() || 1e-9)) * Math.cos(2 * Math.PI * this.rnd());
  private pick = <T>(list: T[]): T => list[Math.floor(this.rnd() * list.length)];

  isEmpty(): boolean {
    return !this.db.get('SELECT 1 FROM Usuario LIMIT 1');
  }

  seedIfEmpty() {
    return this.isEmpty() ? this.run() : null;
  }

  /** BD de demo creadas antes de existir el registro de familias: añade el código sin usar si falta. */
  ensureFamilySignupCode() {
    const hash = this.identity.hash(FAMILY_SIGNUP_DEMO_CODE);
    if (this.db.get('SELECT 1 FROM VinculoFamilia WHERE CodigoHash = ?', hash)) return;
    const student = this.db.get<{ IdI: number }>(
      "SELECT i.IdI FROM Individuo i JOIN Centro c ON c.IdC = i.IdC WHERE c.CodigoCentro = '50000001' AND i.FechaBaja IS NULL AND i.IdI NOT IN (SELECT IdI FROM VinculoFamilia) ORDER BY i.IdI LIMIT 1",
    );
    if (student) this.db.run('INSERT INTO VinculoFamilia (IdI, CodigoHash, FechaAlta) VALUES (?,?,?)', student.IdI, hash, now());
  }

  private loadReference(timestamp: string): number {
    this.db.datos.exec('DELETE FROM ReferenciaValor; DELETE FROM Resultado; DELETE FROM ReferenciaVersion;');
    const idRef = Number(
      this.db.run(
        'INSERT INTO ReferenciaVersion (Nombre, Fuente, Version, FechaCarga, Activa) VALUES (?,?,?,?,1)',
        'Referencia sintética de demostración',
        'Datos sintéticos (no científicos)',
        '0.1-demo',
        timestamp,
      ).lastInsertRowid,
    );
    const insert = this.db.datos.prepare('INSERT INTO ReferenciaValor (IdRef, IdA, Sexo, Edad, L, M, S) VALUES (?,?,?,?,?,?,?)');
    for (const a of this.db.all<{ IdA: number; Clave: string }>('SELECT IdA, Clave FROM Actividad')) {
      for (const sexo of ['M', 'F'] as const) {
        for (let edad = 6; edad <= 16; edad++) {
          const p = BASE_LMS[a.Clave](edad - 6);
          const factor = SEX_FACTOR[sexo][a.Clave] ?? 1;
          insert.run(idRef, a.IdA, sexo, edad, p.L, +(p.M * factor).toFixed(3), p.S);
        }
      }
    }
    return idRef;
  }

  /** Borra y recarga todos los datos de demostración. Devuelve un resumen. */
  run() {
    this.seed = 42;
    const { datos, identidad } = this.db;
    const hoy = today();
    const hace6m = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);

    this.db.dropAuditTriggers();
    datos.exec(`DELETE FROM EventoAuditoria; DELETE FROM VinculoFamilia; DELETE FROM Resultado; DELETE FROM Registro;
      DELETE FROM Matricula; DELETE FROM AsignacionGrupo; DELETE FROM Individuo; DELETE FROM Grupo;
      DELETE FROM ProyectoInvestigador; DELETE FROM ProyectoCentro; DELETE FROM Proyecto;
      DELETE FROM RecuperacionContrasena; DELETE FROM Usuario; DELETE FROM PersAutorizado; DELETE FROM Centro;
      DELETE FROM ReferenciaValor; DELETE FROM ReferenciaVersion; DELETE FROM Actividad;`);
    identidad.exec('DELETE FROM Persona;');
    this.calculation.clearCache();
    const t = now();

    const insAct = datos.prepare(
      `INSERT INTO Actividad (Clave, Nombre, Unidad, ValorMin, ValorMax, AlertaMin, AlertaMax, Derivada, MejorSiMayor, Nivel, FechaAlta)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    );
    for (const a of ACTIVITIES) insAct.run(...a, t);
    const refId = this.loadReference(t);

    const insC = datos.prepare(
      'INSERT INTO Centro (CodigoCentro, Nombre, Descripcion, Localidad, Provincia, FechaAlta) VALUES (?,?,?,?,?,?)',
    );
    const c1 = Number(
      insC.run('50000001', 'CEIP Río Ebro (demo)', 'Centro sintético de demostración', 'Zaragoza', 'Zaragoza', t).lastInsertRowid,
    );
    const c2 = Number(
      insC.run('22000002', 'IES Pirineos (demo)', 'Centro sintético de demostración', 'Huesca', 'Huesca', t).lastInsertRowid,
    );

    const insPA = datos.prepare('INSERT INTO PersAutorizado (IdC, NIF, Nombre, Apellido1, Apellido2, FechaAlta) VALUES (?,?,?,?,?,?)');
    const teacher = (c: number, nif: string, n: string, a1: string, a2: string) => Number(insPA.run(c, nif, n, a1, a2, t).lastInsertRowid);
    const pa1 = teacher(c1, '12345678Z', 'Marta', 'Lacasa', 'Gil');
    const pa2 = teacher(c1, '23456789D', 'Jorge', 'Blasco', 'Ruiz');
    const pa3 = teacher(c2, '34567890V', 'Elena', 'Ibáñez', 'Serrano');

    const insU = datos.prepare(
      'INSERT INTO Usuario (IdC, IdPA, IdExterno, Perfil, Correo, Nombre, ContrasenaHash, FechaAlta) VALUES (?,?,?,?,?,?,?,?)',
    );
    // Todos los usuarios sintéticos comparten la contraseña de demo (un único hash: scrypt es lento a propósito).
    const passwordHash = hashPassword(secret('ARAFIT_DEMO_PASSWORD', DEMO_PASSWORD_DEV));
    const user = (c: number | null, p: number | null, perfil: string, correo: string, nombre: string) =>
      Number(insU.run(c, p, `demo|${correo}`, perfil, correo, nombre, passwordHash, t).lastInsertRowid);
    user(null, null, 'admin', 'admin@arafit.test', 'Administración técnica');
    user(null, null, 'investigacion', 'investigacion@arafit.test', 'Equipo EXER-GENUD');
    user(null, null, 'admin_educativa', 'educativa@arafit.test', 'Administración educativa');
    user(c1, null, 'direccion', 'direccion1@arafit.test', 'Dirección CEIP Río Ebro');
    user(c2, null, 'direccion', 'direccion2@arafit.test', 'Dirección IES Pirineos');
    user(c1, pa1, 'profesorado', 'marta@arafit.test', 'Marta Lacasa (EF)');
    user(c1, pa2, 'profesorado', 'jorge@arafit.test', 'Jorge Blasco (EF)');
    user(c2, pa3, 'profesorado', 'elena@arafit.test', 'Elena Ibáñez (EF)');
    const family = user(c1, null, 'familia', 'familia@arafit.test', 'Familia de Lucía');

    const insG = datos.prepare('INSERT INTO Grupo (IdC, CursoEscolar, Curso, Etiqueta) VALUES (?,?,?,?)');
    const schoolYear = '2026-2027';
    // [centro, curso, etiqueta, edad aprox., medido, autor]
    const groups: [number, string, string, number, boolean, number][] = [
      [c1, '4.º Primaria', 'A', 9.5, true, pa1],
      [c1, '1.º ESO', 'A', 12.5, true, pa1],
      [c1, '1.º ESO', 'B', 12.5, false, pa1],
      [c2, '6.º Primaria', 'B', 11.5, true, pa3],
    ];

    const groupIds: number[] = [];
    for (const [c, curso, etq] of groups) {
      groupIds.push(Number(insG.run(c, schoolYear, curso, etq).lastInsertRowid));
    }

    const insAG = datos.prepare('INSERT INTO AsignacionGrupo (IdPA, IdGr, FechaAlta) VALUES (?,?,?)');
    insAG.run(pa1, groupIds[0], t);
    insAG.run(pa1, groupIds[1], t);
    insAG.run(pa1, groupIds[2], t);
    insAG.run(pa2, groupIds[1], t);
    insAG.run(pa2, groupIds[2], t);
    insAG.run(pa3, groupIds[3], t);

    // Grupos del curso anterior para simular historial de promoción y traslado.
    const prevYear = '2025-2026';
    const prevGr3P = Number(insG.run(c1, prevYear, '3.º Primaria', 'A').lastInsertRowid);
    const prevGr5P = Number(insG.run(c2, prevYear, '5.º Primaria', 'B').lastInsertRowid);
    const prevGr6P = Number(insG.run(c1, prevYear, '6.º Primaria', 'A').lastInsertRowid);

    // --- Proyectos de investigación (demo) ---
    const researchUser = this.db.get<{ IdU: number }>("SELECT IdU FROM Usuario WHERE Correo = 'investigacion@arafit.test'");
    if (researchUser) {
      const idP = Number(
        datos
          .prepare('INSERT INTO Proyecto (Nombre, Descripcion, FechaInicio, FechaFin, FechaAlta) VALUES (?,?,?,?,?)')
          .run(
            'ARAFIT Piloto 2026-2027',
            'Estudio piloto de condición física en centros escolares de Aragón',
            '2026-09-01',
            '2027-06-30',
            t,
          ).lastInsertRowid,
      );
      datos.prepare('INSERT INTO ProyectoCentro (IdP, IdC, FechaAlta) VALUES (?,?,?)').run(idP, c1, t);
      datos.prepare('INSERT INTO ProyectoCentro (IdP, IdC, FechaAlta) VALUES (?,?,?)').run(idP, c2, t);
      datos
        .prepare("INSERT INTO ProyectoInvestigador (IdP, IdU, Rol, FechaAlta) VALUES (?,?,'investigador_principal',?)")
        .run(idP, researchUser.IdU, t);

      // Proyecto cerrado del año anterior
      const idP2 = Number(
        datos
          .prepare('INSERT INTO Proyecto (Nombre, Descripcion, FechaInicio, FechaFin, FechaAlta, FechaBaja) VALUES (?,?,?,?,?,?)')
          .run(
            'Estudio obesidad infantil 2025',
            'Medición de IMC y perímetro de cintura en centros de Zaragoza',
            '2025-01-15',
            '2025-06-30',
            t,
            '2025-07-15',
          ).lastInsertRowid,
      );
      datos.prepare('INSERT INTO ProyectoCentro (IdP, IdC, FechaAlta) VALUES (?,?,?)').run(idP2, c1, t);
      datos
        .prepare("INSERT INTO ProyectoInvestigador (IdP, IdU, Rol, FechaAlta) VALUES (?,?,'investigador',?)")
        .run(idP2, researchUser.IdU, t);
    }

    const acts = Object.fromEntries(this.db.all<Actividad>('SELECT * FROM Actividad').map((a) => [a.Clave, a]));
    const refValue = (idA: number, sexo: string, edad: number) => {
      const rows = datos
        .prepare('SELECT * FROM ReferenciaValor WHERE IdRef = ? AND IdA = ? AND Sexo = ? ORDER BY Edad')
        .all(refId, idA, sexo) as unknown as RefRow[];
      const i = Math.min(rows.length - 2, Math.max(0, Math.floor(edad - 6)));
      const w = edad - rows[i].Edad;
      const lerp = (k: 'L' | 'M' | 'S') => rows[i][k] + (rows[i + 1][k] - rows[i][k]) * w;
      return { L: lerp('L'), M: lerp('M'), S: lerp('S') };
    };

    const insI = datos.prepare('INSERT INTO Individuo (IdC, IdGr) VALUES (?,?)');
    const insM = datos.prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)');
    const insR = datos.prepare(
      `INSERT INTO Registro (IdI, IdA, IdPA, Lectura, FechaLectura, FechaAlta, EdadAnios, SexoReferencia, FueraDeRango, IdCliente, Valida)
       VALUES (?,?,?,?,?,?,?,?,0,?,1)`,
    );
    let n = 0;
    let lucia: number | null = null;
    const studentMeta = new Map<number, { birth: string; sexo: 'M' | 'F'; zBase: number }>();

    for (let gi = 0; gi < groups.length; gi++) {
      const [c, curso, etq, baseAge, measured, author] = groups[gi];
      const idGr = groupIds[gi];
      for (let k = 0; k < 24; k++) {
        n++;
        const sexo = k % 2 ? 'F' : 'M';
        const isLucia = k === 1 && etq === 'A' && curso === '1.º ESO';
        const nombre = isLucia ? 'Lucía' : this.pick(sexo === 'M' ? FIRST_NAMES_M : FIRST_NAMES_F);
        const birthDays = Math.round((baseAge + (this.rnd() - 0.5) * 0.9) * 365.25);
        const birth = new Date(new Date(hoy).getTime() - birthDays * 86400000).toISOString().slice(0, 10);
        const idI = Number(insI.run(c, idGr).lastInsertRowid);
        insM.run(idI, c, idGr, t);
        this.identity.register(idI, {
          nif: k % 5 === 4 ? null : syntheticNif(n),
          nombre,
          apellido1: this.pick(LAST_NAMES),
          apellido2: this.pick(LAST_NAMES),
          fechaNac: birth,
          idG: this.identity.genderId(sexo),
        });
        if (isLucia && !lucia) lucia = idI;
        if (!measured) continue;

        const zBase = this.gauss() * 0.8;
        studentMeta.set(idI, { birth, sexo, zBase });
        for (const [fecha, delta] of [
          [hace6m, -0.25],
          [hoy, 0],
        ] as const) {
          const edad = (new Date(fecha).getTime() - new Date(birth).getTime()) / (365.25 * 86400000);
          for (const clave of ['peso', 'talla', 'cintura', 'salto', 'dinamometria', 'palier', 'flexion']) {
            if (fecha === hace6m && !['salto', 'palier', 'peso', 'talla'].includes(clave)) continue;
            const p = refValue(acts[clave].IdA, sexo, edad);
            const z = zBase + this.gauss() * 0.6 + (['salto', 'palier', 'dinamometria'].includes(clave) ? delta : 0);
            const raw = p.L === 0 ? p.M * Math.exp(p.S * z) : p.M * (1 + p.L * p.S * z) ** (1 / p.L);
            insR.run(idI, acts[clave].IdA, author, +raw.toFixed(1), fecha, t, +edad.toFixed(2), sexo, `seed-${idI}-${clave}-${fecha}`);
          }
        }
      }
    }

    // --- Historiales académicos de ejemplo (para la demo) ---
    // Alumno 1 del grupo 4.º Primaria A: simular que el año pasado estaba en 3.º Primaria A.
    const alumnoPromocion = this.db.get<{ IdI: number }>('SELECT IdI FROM Individuo WHERE IdGr = ? LIMIT 1', groupIds[0]);
    if (alumnoPromocion) {
      // Reescribimos su matrícula: primero 3.º Primaria (cerrada), luego 4.º Primaria (actual).
      datos.prepare('DELETE FROM Matricula WHERE IdI = ?').run(alumnoPromocion.IdI);
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta, FechaBaja) VALUES (?,?,?,?,?)')
        .run(alumnoPromocion.IdI, c1, prevGr3P, '2025-09-01', '2026-06-20');
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)')
        .run(alumnoPromocion.IdI, c1, groupIds[0], '2026-09-01');
    }

    // Alumno 1 del grupo 1.º ESO A: simular que vino de 6.º Primaria en CEIP Río Ebro.
    const alumnoEso = this.db.get<{ IdI: number }>('SELECT IdI FROM Individuo WHERE IdGr = ? LIMIT 1', groupIds[1]);
    if (alumnoEso) {
      datos.prepare('DELETE FROM Matricula WHERE IdI = ?').run(alumnoEso.IdI);
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta, FechaBaja) VALUES (?,?,?,?,?)')
        .run(alumnoEso.IdI, c1, prevGr6P, '2025-09-01', '2026-06-20');
      datos.prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)').run(alumnoEso.IdI, c1, groupIds[1], '2026-09-01');
    }

    // Un alumno de 6.º Primaria B (IES Pirineos): simular que el año pasado estaba en 5.º Primaria B allí.
    const alumnoTraslado = this.db.get<{ IdI: number }>('SELECT IdI FROM Individuo WHERE IdGr = ? LIMIT 1 OFFSET 2', groupIds[3]);
    if (alumnoTraslado) {
      datos.prepare('DELETE FROM Matricula WHERE IdI = ?').run(alumnoTraslado.IdI);
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta, FechaBaja) VALUES (?,?,?,?,?)')
        .run(alumnoTraslado.IdI, c2, prevGr5P, '2025-09-01', '2026-06-20');
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)')
        .run(alumnoTraslado.IdI, c2, groupIds[3], '2026-09-01');
    }

    // Lucía: simular que vino trasladada de IES Pirineos (5.º Primaria B) a CEIP Río Ebro (1.º ESO A).
    if (lucia) {
      datos.prepare('DELETE FROM Matricula WHERE IdI = ?').run(lucia);
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta, FechaBaja) VALUES (?,?,?,?,?)')
        .run(lucia, c2, prevGr5P, '2025-09-01', '2026-03-15');
      datos
        .prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta, FechaBaja) VALUES (?,?,?,?,?)')
        .run(lucia, c1, prevGr6P, '2026-03-15', '2026-06-20');
      datos.prepare('INSERT INTO Matricula (IdI, IdC, IdGr, FechaAlta) VALUES (?,?,?,?)').run(lucia, c1, groupIds[1], '2026-09-01');

      datos
        .prepare('INSERT INTO VinculoFamilia (IdI, IdU, CodigoHash, FechaAlta) VALUES (?,?,?,?)')
        .run(lucia, family, this.identity.hash(FAMILY_DEMO_CODE), t);

      // Otro escolar del mismo centro con un código aún sin usar, para probar el registro de familias.
      const other = datos.prepare('SELECT IdI FROM Individuo WHERE IdC = ? AND IdI <> ? ORDER BY IdI LIMIT 1').get(c1, lucia) as
        | { IdI: number }
        | undefined;
      if (other) {
        datos
          .prepare('INSERT INTO VinculoFamilia (IdI, CodigoHash, FechaAlta) VALUES (?,?,?)')
          .run(other.IdI, this.identity.hash(FAMILY_SIGNUP_DEMO_CODE), t);
      }
    }

    // --- Mediciones del curso anterior para alumnos con historial ---
    const prevOct = '2025-10-15';
    const prevMar = '2026-03-01';
    const prevClaves = ['peso', 'talla', 'salto', 'palier'];
    const addPrevMeasurements = (idI: number, author: number, fechas: string[]) => {
      const meta = studentMeta.get(idI);
      if (!meta) return;
      for (const fecha of fechas) {
        const edad = (new Date(fecha).getTime() - new Date(meta.birth).getTime()) / (365.25 * 86400000);
        for (const clave of prevClaves) {
          const p = refValue(acts[clave].IdA, meta.sexo, edad);
          const z = meta.zBase + this.gauss() * 0.6 - 0.5;
          const raw = p.L === 0 ? p.M * Math.exp(p.S * z) : p.M * (1 + p.L * p.S * z) ** (1 / p.L);
          insR.run(idI, acts[clave].IdA, author, +raw.toFixed(1), fecha, t, +edad.toFixed(2), meta.sexo, `seed-${idI}-${clave}-${fecha}`);
        }
      }
    };

    if (alumnoPromocion) addPrevMeasurements(alumnoPromocion.IdI, pa1, [prevOct, prevMar]);
    if (alumnoEso) addPrevMeasurements(alumnoEso.IdI, pa1, [prevOct, prevMar]);
    if (alumnoTraslado) addPrevMeasurements(alumnoTraslado.IdI, pa3, [prevOct, prevMar]);
    if (lucia) addPrevMeasurements(lucia, pa3, [prevOct, prevMar]);

    this.calculation.recalculateAll(refId);
    this.db.createAuditTriggers();
    return { individuos: n, lucia };
  }
}
