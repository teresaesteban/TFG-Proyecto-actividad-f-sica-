import fs from 'node:fs';
import path from 'node:path';
import { Injectable, OnModuleDestroy } from '@nestjs/common';

import { AUDIT_TRIGGERS, DATOS_SCHEMA, DROP_AUDIT_TRIGGERS, IDENTIDAD_SCHEMA } from './schema';
import { SqlValue } from './types';

// Un require dinámico evita que Vite/Vitest intente resolver el módulo integrado node:sqlite.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
type Db = InstanceType<typeof DatabaseSync>;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  /** Esquema de datos pseudonimizados. */
  readonly datos: Db;
  /** Esquema de identidad (datos personales cifrados), aislado en otro fichero (PEC2 §7). */
  readonly identidad: Db;

  constructor() {
    const inMemory = !!process.env.ARAFIT_MEMORY;
    const dir = process.env.ARAFIT_DATA_DIR || path.join(process.cwd(), 'data');
    if (!inMemory) fs.mkdirSync(dir, { recursive: true });

    this.datos = new DatabaseSync(inMemory ? ':memory:' : path.join(dir, 'datos.db'));
    this.identidad = new DatabaseSync(inMemory ? ':memory:' : path.join(dir, 'identidad.db'));
    this.datos.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    this.datos.exec(DATOS_SCHEMA);
    this.migrate();
    this.createAuditTriggers();
    this.identidad.exec(IDENTIDAD_SCHEMA);
  }

  /** Columnas añadidas después de la primera versión (CREATE TABLE IF NOT EXISTS no altera tablas existentes). */
  private migrate() {
    const columns = this.datos.prepare('PRAGMA table_info(Usuario)').all() as { name: string }[];
    if (!columns.some((c) => c.name === 'ContrasenaHash')) this.datos.exec('ALTER TABLE Usuario ADD COLUMN ContrasenaHash TEXT');
  }

  onModuleDestroy() {
    this.datos.close();
    this.identidad.close();
  }

  get<T>(sql: string, ...params: SqlValue[]): T | undefined {
    return this.datos.prepare(sql).get(...params) as T | undefined;
  }

  all<T>(sql: string, ...params: SqlValue[]): T[] {
    return this.datos.prepare(sql).all(...params) as T[];
  }

  run(sql: string, ...params: SqlValue[]) {
    return this.datos.prepare(sql).run(...params);
  }

  /** Ejecuta `fn` en una transacción sobre `datos`; revierte si lanza. */
  transaction<T>(fn: () => T): T {
    this.datos.exec('BEGIN');
    try {
      const result = fn();
      this.datos.exec('COMMIT');
      return result;
    } catch (error) {
      this.datos.exec('ROLLBACK');
      throw error;
    }
  }

  createAuditTriggers() {
    this.datos.exec(AUDIT_TRIGGERS);
  }

  dropAuditTriggers() {
    this.datos.exec(DROP_AUDIT_TRIGGERS);
  }
}
