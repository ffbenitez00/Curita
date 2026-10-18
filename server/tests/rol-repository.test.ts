import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';

import type { Executor } from '../src/db.js';
import { createRolRepository } from '../src/modules/rol/rol.repository.js';

const ROL = '44444444-4444-4444-8444-444444444444';
const PERMISO_A = '55555555-5555-4555-8555-555555555555';
const PERMISO_B = '66666666-6666-4666-8666-666666666666';
const PERMISO_C = '77777777-7777-4777-8777-777777777777';

type Consulta = { sql: string; params: unknown[] };

/**
 * Driver real de drizzle que solo captura el SQL. El mapeo de `pg-proxy` es
 * posicional: las filas van como arrays en el orden de la seleccion.
 */
function capturando(
  responder: (consulta: Consulta) => unknown[] = () => [],
  consultas: Consulta[] = [],
) {
  const db = drizzle(async (sql: string, params: unknown[]) => {
    const consulta = { sql, params };
    consultas.push(consulta);
    return { rows: responder(consulta) };
  });
  return {
    consultas,
    repository: createRolRepository(db as unknown as Executor),
  };
}

function del(consultas: Consulta[], patron: RegExp): Consulta[] {
  return consultas.filter((c) => patron.test(c.sql));
}

describe('listarConPermisosActivos', () => {
  it('agrupa los permisos por rol e ignora los roles sin permisos', async () => {
    // `leftJoin` devuelve `permiso: null` cuando el rol no tiene ninguno.
    const filas = [
      [ROL, 'HOSPITAL_ADMIN', 'Administración de un hospital', 'usuarios.ver'],
      [
        ROL,
        'HOSPITAL_ADMIN',
        'Administración de un hospital',
        'usuarios.crear',
      ],
      [
        '88888888-8888-4888-8888-888888888888',
        'PACIENTE',
        'Sus propios datos',
        null,
      ],
    ];

    const { repository } = capturando(() => filas);

    const items = await repository.listarConPermisosActivos();

    expect(items).toEqual([
      {
        id: ROL,
        nombre: 'HOSPITAL_ADMIN',
        descripcion: 'Administración de un hospital',
        permisos: ['usuarios.ver', 'usuarios.crear'],
      },
      {
        id: '88888888-8888-4888-8888-888888888888',
        nombre: 'PACIENTE',
        descripcion: 'Sus propios datos',
        permisos: [],
      },
    ]);
  });

  it('filtra por los roles dados de baja', async () => {
    const { consultas, repository } = capturando();

    await repository.listarConPermisosActivos();

    expect(consultas).toHaveLength(1);
    expect(consultas[0].sql).toContain('"rol"."fecha_baja" is null');
    expect(consultas[0].sql).toContain('"permiso_rol"."fecha_baja" is null');
    expect(consultas[0].sql).toContain('"permiso"."fecha_baja" is null');
  });
});

const ACTIVO = [PERMISO_A, null];
const DADO_DE_BAJA = [PERMISO_A, new Date('2026-01-01T00:00:00Z')];

describe('reemplazarPermisos', () => {
  it('no escribe nada cuando el conjunto no cambia', async () => {
    const { consultas, repository } = capturando(() => [ACTIVO]);

    await repository.reemplazarPermisos(ROL, [PERMISO_A]);

    expect(del(consultas, /update/i)).toHaveLength(0);
    expect(del(consultas, /insert/i)).toHaveLength(0);
  });

  it('da de baja solo los permisos que salen', async () => {
    const { consultas, repository } = capturando(() => [
      ACTIVO,
      [PERMISO_B, null],
    ]);

    await repository.reemplazarPermisos(ROL, [PERMISO_A]);

    const updates = del(consultas, /update/i);
    expect(updates).toHaveLength(1);
    expect(updates[0].sql).toContain('"fecha_baja" = now()');
    // Solo el B sale: el A se deja como estaba.
    expect(updates[0].params).toContain(PERMISO_B);
    expect(updates[0].params).not.toContain(PERMISO_A);
  });

  it('restaura los permisos dados de baja que vuelven', async () => {
    // `select` no filtra por `fecha_baja`: una fila dada de baja se puede
    // volver a activar en vez de insertar un duplicado que romperia la PK.
    const { consultas, repository } = capturando(() => [DADO_DE_BAJA]);

    await repository.reemplazarPermisos(ROL, [PERMISO_A]);

    const updates = del(consultas, /update/i);
    expect(updates).toHaveLength(1);
    expect(updates[0].sql).toContain('"fecha_actualizacion" = now()');
    // `fechaBaja: null` viaja como bind param, no como literal en el SQL.
    expect(updates[0].params[0]).toBeNull();
    expect(updates[0].params).toContain(PERMISO_A);
    expect(del(consultas, /insert/i)).toHaveLength(0);
  });

  it('inserta los permisos nuevos', async () => {
    const { consultas, repository } = capturando(() => [ACTIVO]);

    await repository.reemplazarPermisos(ROL, [PERMISO_A, PERMISO_B, PERMISO_C]);

    const inserts = del(consultas, /insert/i);
    expect(inserts).toHaveLength(1);
    expect(inserts[0].params).toContain(PERMISO_B);
    expect(inserts[0].params).toContain(PERMISO_C);
    expect(inserts[0].params).not.toContain(PERMISO_A);
  });

  it('deja el rol sin asignaciones cuando se le pasa un conjunto vacio', async () => {
    const { consultas, repository } = capturando(() => [
      ACTIVO,
      [PERMISO_B, null],
    ]);

    await repository.reemplazarPermisos(ROL, []);

    const updates = del(consultas, /update/i);
    expect(updates).toHaveLength(1);
    expect(updates[0].sql).toContain('"fecha_baja" = now()');
    expect(updates[0].params).toContain(PERMISO_A);
    expect(updates[0].params).toContain(PERMISO_B);
    expect(del(consultas, /insert/i)).toHaveLength(0);
  });
});
