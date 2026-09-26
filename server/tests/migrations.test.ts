import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const migrationsDir = fileURLToPath(
  new URL('../src/db/migrations/', import.meta.url),
);

function readMigration(prefix: string): string {
  const file = readdirSync(migrationsDir).find(
    (name) => name.startsWith(prefix) && name.endsWith('.sql'),
  );
  if (!file) {
    throw new Error(`No se encontró una migración con prefijo "${prefix}"`);
  }
  return readFileSync(join(migrationsDir, file), 'utf8');
}

function statementWith(sql: string, indexName: string): string {
  const statement = sql
    .split(';')
    .find((candidate) => candidate.includes(indexName));
  if (!statement) {
    throw new Error(`La migración no contiene el índice "${indexName}"`);
  }
  return statement;
}

describe('migración 0001: índices únicos parciales de asignaciones', () => {
  const migration = readMigration('0001_');

  it.each([
    'usuario_rol_asignacion_activa_idx',
    'usuario_permiso_asignacion_activa_idx',
  ])(
    'el índice %s es único, parcial sobre filas activas y trata NULL como valor',
    (indexName) => {
      const statement = statementWith(migration, indexName);
      expect(statement).toContain('CREATE UNIQUE INDEX');
      expect(statement).toContain('NULLS NOT DISTINCT');
      expect(statement).toContain('WHERE "fecha_baja" IS NULL');
    },
  );
});

describe('migración 0002: seed del catálogo de roles', () => {
  const seed = readMigration('0002_');

  it('incluye los 7 roles base', () => {
    for (const nombre of [
      'SUPER_ADMIN',
      'HOSPITAL_ADMIN',
      'MEDICO',
      'ENFERMERO',
      'RECEPCIONISTA',
      'PACIENTE',
      'AUDITOR',
    ]) {
      expect(seed).toContain(`'${nombre}'`);
    }
  });

  it('es idempotente mediante ON CONFLICT ("nombre") DO NOTHING', () => {
    expect(seed).toContain('ON CONFLICT ("nombre") DO NOTHING');
  });
});

describe('migración 0003: backfill de PACIENTE global', () => {
  const backfill = readMigration('0003_');

  it('solo asigna PACIENTE a usuarios sin asignación activa', () => {
    expect(backfill).toContain(`r."nombre" = 'PACIENTE'`);
    expect(backfill).toContain('NOT EXISTS');
    // El predicado aparece entre comillas de identificador en el SQL.
    expect(backfill.replaceAll('"', '')).toContain('fecha_baja IS NULL');
    expect(backfill).toContain('ON CONFLICT DO NOTHING');
  });
});
