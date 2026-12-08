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
  // Normaliza los fines de linea: con `core.autocrlf` de Windows el archivo
  // llega con CRLF y las aserciones que comparan contra un `\n` fallarian solo
  // en esa plataforma.
  return readFileSync(join(migrationsDir, file), 'utf8').replace(/\r\n/g, '\n');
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

describe('migración 0004: profesionales', () => {
  const migration = readMigration('0004_');

  it.each([
    'medico_numero_matricula_activo_idx',
    'enfermero_numero_matricula_activo_idx',
    'farmaceuta_numero_matricula_activo_idx',
    'especialidad_nombre_activo_idx',
    'medico_especialidad_asignacion_activa_idx',
  ])('el índice %s es único y parcial sobre filas activas', (indexName) => {
    const statement = statementWith(migration, indexName);
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });

  it.each(['profesional', 'medico', 'enfermero', 'farmaceuta'])(
    '%s usa id_persona como clave primaria',
    (tabla) => {
      expect(migration).toContain(
        `CREATE TABLE "${tabla}" (\n\t"id_persona" uuid PRIMARY KEY NOT NULL`,
      );
    },
  );

  it('la FK de los subtipos apunta a profesional.id_persona', () => {
    for (const tabla of ['medico', 'enfermero', 'farmaceuta']) {
      expect(migration).toContain(
        `ALTER TABLE "${tabla}" ADD CONSTRAINT "${tabla}_id_persona_profesional_id_persona_fk"`,
      );
    }
  });
});

describe('migración 0005: catálogo de farmacia', () => {
  const migration = readMigration('0005_');

  it('crea farmaco, principio_activo y excipiente', () => {
    for (const tabla of ['farmaco', 'principio_activo', 'excipiente']) {
      expect(migration).toContain(`CREATE TABLE "${tabla}"`);
    }
  });

  it.each([
    'farmaco_pa_asignacion_activa_idx',
    'farmaco_ex_asignacion_activa_idx',
    'contraindicado_con_asignacion_activa_idx',
    'contraindicado_en_asignacion_activa_idx',
    'condicion_nombre_activo_idx',
  ])('el índice %s es único y parcial sobre filas activas', (indexName) => {
    const statement = statementWith(migration, indexName);
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });

  it('renombra la segunda FK de contraindicado_con', () => {
    expect(migration).toContain('"id_farmaco_relacionado" uuid NOT NULL');
    expect(migration).not.toContain(
      '"id_farmaco" uuid NOT NULL,\n\t"id_farmaco"',
    );
  });

  it('nombra distinto el constraint de cada FK a farmaco.id', () => {
    expect(migration).toContain(
      'ADD CONSTRAINT "contraindicado_con_id_farmaco_farmaco_id_fk"',
    );
    expect(migration).toContain(
      'ADD CONSTRAINT "contraindicado_con_id_farmaco_relacionado_farmaco_id_fk"',
    );
  });

  it('impide la auto-referencia en contraindicado_con', () => {
    // Drizzle califica las columnas del check con el nombre de la tabla; se
    // quita la calificacion para comparar solo la expresion.
    const sql = migration
      .replaceAll('"', '')
      .replaceAll('contraindicado_con.', '');
    expect(sql).toContain('CHECK (id_farmaco <> id_farmaco_relacionado)');
  });
});

describe('migración 0006: estudios', () => {
  const migration = readMigration('0006_');

  it('crea el enum estado_estudio en snake_case', () => {
    // Drizzle califica el tipo con el schema: se separa el nombre del enum de
    // sus valores para no depender de ese detalle.
    expect(migration).toContain('CREATE TYPE "public"."estado_estudio_enum"');
    expect(migration).toContain(
      "AS ENUM('pendiente', 'en_revision', 'aceptado')",
    );
  });

  it('el enum no se llama igual que la tabla estado_estudio', () => {
    // Una tabla posee implicitamente un tipo con su nombre: un enum homonimo
    // haria fallar la migracion.
    expect(migration).not.toContain('CREATE TYPE "public"."estado_estudio" ');
    expect(migration).toContain('CREATE TABLE "estado_estudio"');
  });

  it('estado_estudio tiene PK compuesta (id_estudio, numero)', () => {
    expect(migration).toContain(
      'CONSTRAINT "estado_estudio_id_estudio_numero_pk" PRIMARY KEY("id_estudio","numero")',
    );
  });

  it('el numero es serial global por tabla', () => {
    expect(migration).toContain('"numero" serial NOT NULL');
  });

  it('estudio.id_hospital es nullable con ON DELETE set null', () => {
    expect(migration).toContain('"id_hospital" uuid,');
    expect(migration).toContain(
      'ALTER TABLE "estudio" ADD CONSTRAINT "estudio_id_hospital_hospital_id_fk"',
    );
    expect(migration).toContain('ON DELETE set null');
  });

  it('estado_estudio.id_usuario es nullable', () => {
    expect(migration).toContain('"id_usuario" uuid,');
  });

  it('indexa (id_estudio, numero) para leer el estado actual', () => {
    const statement = statementWith(
      migration,
      'estado_estudio_estudio_numero_idx',
    );
    expect(statement).toContain('CREATE INDEX');
    expect(statement).toContain('("id_estudio","numero")');
  });

  it('estudio_condicion es unico y parcial sobre asignaciones activas', () => {
    const statement = statementWith(
      migration,
      'estudio_condicion_asignacion_activa_idx',
    );
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('("id_estudio","id_condicion")');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });
});

describe('migración 0007: turnos', () => {
  const migration = readMigration('0007_');

  it('declara las horas como time, no como timestamp', () => {
    expect(migration).toContain('"hora_inicio" time NOT NULL');
    expect(migration).toContain('"hora_fin" time NOT NULL');
    expect(migration).not.toContain('"hora_inicio" timestamp');
  });

  it('usa en_atencion sin acento', () => {
    expect(migration).toContain("'en_atencion'");
    expect(migration).not.toContain('en_atención');
  });

  it('el enum no se llama igual que la tabla estado_turno', () => {
    // Una tabla posee implicitamente un tipo con su nombre: un enum homonimo
    // haria fallar la migracion.
    expect(migration).not.toContain('CREATE TYPE "public"."estado_turno" ');
    expect(migration).toContain('CREATE TABLE "estado_turno"');
  });

  it('estado_turno tiene PK compuesta y numero serial', () => {
    expect(migration).toContain(
      'CONSTRAINT "estado_turno_id_turno_numero_pk" PRIMARY KEY("id_turno","numero")',
    );
    expect(migration).toContain('"numero" serial NOT NULL');
  });

  it('la FK compuesta de visita respeta el orden de la PK', () => {
    // Postgres exige que el orden de columnas coincida con un indice unico
    // compatible: si se invirtiera, la migracion fallaria.
    expect(migration).toContain(
      'FOREIGN KEY ("id_turno","numero_estado_turno") REFERENCES "public"."estado_turno"("id_turno","numero")',
    );
    expect(migration).toContain('ADD CONSTRAINT "visita_estado_turno_fk"');
  });

  it('turno.id_hospital es NOT NULL', () => {
    expect(migration).toContain('"id_hospital" uuid NOT NULL');
  });

  it('valida que hora_fin sea posterior a hora_inicio', () => {
    // Drizzle califica las columnas del check con el nombre de la tabla; se
    // quita la calificacion para comparar solo la expresion.
    const sql = migration.replaceAll('"', '').replaceAll('turno.', '');
    expect(sql).toContain('CHECK (hora_fin > hora_inicio)');
  });

  it('no se puede borrar una especialidad que tiene turnos', () => {
    expect(migration).toContain(
      'ADD CONSTRAINT "turno_id_especialidad_especialidad_id_fk"',
    );
    expect(
      statementWith(migration, 'turno_id_especialidad_especialidad_id_fk'),
    ).toContain('ON DELETE restrict');
  });

  it('consultorio tiene unicidad parcial por hospital', () => {
    const statement = statementWith(
      migration,
      'consultorio_hospital_numero_activo_idx',
    );
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('("id_hospital","numero")');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });

  it('indexa el turno por hospital+fecha, medico+fecha y especialidad', () => {
    for (const [nombre, columnas] of [
      ['turno_hospital_fecha_idx', '("id_hospital","fecha")'],
      ['turno_medico_fecha_idx', '("id_persona","fecha")'],
      ['turno_especialidad_idx', '("id_especialidad")'],
    ]) {
      const statement = statementWith(migration, nombre);
      expect(statement).toContain('CREATE INDEX');
      expect(statement).toContain(columnas);
    }
  });
});

describe('migración 0008: farmacia', () => {
  const migration = readMigration('0008_');

  // Drizzle califica las columnas del check con el nombre de la tabla y emite
  // un solo par de parentesis; se quita la calificacion para comparar solo la
  // expresion.
  const sinCalificar = (tabla: string) =>
    migration.replaceAll('"', '').replaceAll(`${tabla}.`, '');

  it('crea los enums con los valores acordados', () => {
    // Drizzle califica el tipo con el schema y separa los valores con espacio.
    expect(migration).toContain('CREATE TYPE "public"."estado_lote_enum"');
    expect(migration).toContain(
      "AS ENUM('disponible', 'vencido', 'defectuoso', 'descartado', 'consumido')",
    );
    expect(migration).toContain('CREATE TYPE "public"."estado_receta_enum"');
    expect(migration).toContain(
      "AS ENUM('disponible', 'consumida', 'vencida')",
    );
  });

  it('ningun enum se llama igual que su tabla homonima', () => {
    // Una tabla posee implicitamente un tipo con su nombre: un enum homonimo
    // haria fallar la migracion.
    for (const tabla of ['estado_lote', 'estado_receta']) {
      expect(migration).not.toContain(`CREATE TYPE "public"."${tabla}" `);
      expect(migration).toContain(`CREATE TABLE "${tabla}"`);
    }
  });

  it.each([
    ['estado_lote_id_lote_numero_pk', '("id_lote","numero")'],
    ['estado_receta_id_receta_numero_pk', '("id_receta","numero")'],
  ])('usa PK compuesta en %s', (constraint, columnas) => {
    expect(migration).toContain(
      `CONSTRAINT "${constraint}" PRIMARY KEY${columnas}`,
    );
    expect(migration).toContain('"numero" serial NOT NULL');
  });

  it('lote valida la coherencia de cantidades', () => {
    expect(sinCalificar('lote')).toContain(
      'CHECK (cantidad_disponible >= 0 AND cantidad_disponible <= cantidad)',
    );
  });

  it('lote.cantidad_disponible arranca en 0', () => {
    expect(migration).toContain(
      '"cantidad_disponible" integer DEFAULT 0 NOT NULL',
    );
  });

  it('retiro exige paridad de nulos en la FK a estado_receta', () => {
    expect(sinCalificar('retiro')).toContain(
      'CHECK ((id_receta IS NULL) = (numero_estado_receta IS NULL))',
    );
  });

  it('retiro valida cantidad positiva', () => {
    expect(sinCalificar('retiro')).toContain('CHECK (cantidad > 0)');
  });

  it('la FK compuesta de retiro respeta el orden de la PK', () => {
    expect(migration).toContain(
      'FOREIGN KEY ("id_receta","numero_estado_receta") REFERENCES "public"."estado_receta"("id_receta","numero")',
    );
    expect(migration).toContain('ADD CONSTRAINT "retiro_estado_receta_fk"');
  });

  it('receta.id_hospital es NOT NULL y receta.id_persona referencia medico', () => {
    expect(migration).toContain('"id_hospital" uuid NOT NULL');
    expect(migration).toContain('"id_persona" uuid NOT NULL');
    expect(
      statementWith(migration, 'receta_id_hospital_hospital_id_fk'),
    ).toContain('ON DELETE cascade');
    expect(
      statementWith(migration, 'receta_id_persona_medico_id_persona_fk'),
    ).toContain('ON DELETE restrict');
  });

  it('no se puede borrar un farmaco con lotes ni con recetas', () => {
    // RESTRICT: el historial de consumo no se pierde al borrar el farmaco.
    for (const constraint of [
      'lote_id_farmaco_farmaco_id_fk',
      'receta_id_farmaco_farmaco_id_fk',
    ]) {
      expect(statementWith(migration, constraint)).toContain(
        'ON DELETE restrict',
      );
    }
  });

  it('borrar el lote cascada a su estado y a sus retiros', () => {
    expect(
      statementWith(migration, 'estado_lote_id_lote_lote_id_fk'),
    ).toContain('ON DELETE cascade');
    expect(statementWith(migration, 'retiro_id_lote_lote_id_fk')).toContain(
      'ON DELETE cascade',
    );
  });
});

describe('migración 0011: consultorio en turno', () => {
  const migration = readMigration('0011_');

  it('agrega turno.id_consultorio con FK set null', () => {
    expect(migration).toContain(
      'ALTER TABLE "turno" ADD COLUMN "id_consultorio" uuid',
    );
    expect(
      statementWith(migration, 'turno_id_consultorio_consultorio_id_fk'),
    ).toContain('ON DELETE set null');
  });

  it('backfillea desde el ultimo estado antes de borrar la columna vieja', () => {
    const backfill = migration.indexOf('UPDATE "turno" AS t');
    const drop = migration.indexOf(
      'ALTER TABLE "estado_turno" DROP COLUMN "id_consultorio"',
    );

    expect(backfill).toBeGreaterThan(-1);
    expect(drop).toBeGreaterThan(backfill);
    expect(migration).toContain('ORDER BY et."numero" DESC');
  });

  it('crea el indice por hospital, consultorio y fecha', () => {
    expect(
      statementWith(migration, 'turno_hospital_consultorio_fecha_idx'),
    ).toContain('("id_hospital","id_consultorio","fecha")');
  });

  it('elimina la FK y la columna de estado_turno', () => {
    expect(migration).toContain(
      'ALTER TABLE "estado_turno" DROP CONSTRAINT "estado_turno_id_consultorio_consultorio_id_fk"',
    );
    expect(migration).toContain(
      'ALTER TABLE "estado_turno" DROP COLUMN "id_consultorio"',
    );
  });
});

describe('migración 0012: rechazo de estudios', () => {
  const migration = readMigration('0012_');

  it('agrega el valor rechazado al enum sin recrearlo', () => {
    expect(migration).toContain(
      'ALTER TYPE "public"."estado_estudio_enum" ADD VALUE \'rechazado\'',
    );
    // Recrear el tipo perderia los estados ya registrados.
    expect(migration).not.toContain('DROP TYPE');
  });
});

describe('migración 0019: estado ausente del turno', () => {
  const migration = readMigration('0019_');

  it('agrega el valor ausente al enum sin recrearlo', () => {
    expect(migration).toContain(
      'ALTER TYPE "public"."estado_turno_enum" ADD VALUE \'ausente\'',
    );
    // Los turnos ya registrados conservan su estado.
    expect(migration).not.toContain('DROP TYPE');
  });
});
