import { describe, expect, it, vi } from 'vitest';

import type { Executor } from '../src/db.js';
import { createHospitalRepository } from '../src/modules/hospital/hospital.repository.js';
import { createPermisoRepository } from '../src/modules/permiso/permiso.repository.js';
import { createUsuarioPermisoRepository } from '../src/modules/usuario/usuarioPermiso.repository.js';
import { createUsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import { createUsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

function buildFakeExecutor() {
  const rows: unknown[] = [];
  const limit = vi.fn(async () => rows);
  const where = vi.fn(() => Object.assign(Promise.resolve(rows), { limit }));
  const join: Record<string, unknown> = {};
  const innerJoin = vi.fn(() => join);
  join.where = where;
  join.innerJoin = innerJoin;
  const from = vi.fn(() => join);
  const select = vi.fn(() => ({ from }));
  const executor = { select } as unknown as Executor;
  return {
    executor,
    select,
    innerJoin,
    where,
    limit,
    setRows: (next: unknown[]) => rows.splice(0, rows.length, ...next),
  };
}

describe('usuario repository', () => {
  it('buscarPorEmailConCredenciales devuelve la fila con el hash', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([
      {
        id: 'usuario-1',
        personaId: 'persona-1',
        nombre: 'Ana',
        apellido: 'Pérez',
        email: 'ana@example.com',
        passwordHash: 'hash',
        fechaBaja: null,
      },
    ]);

    const repo = createUsuarioRepository(fake.executor);
    const row = await repo.buscarPorEmailConCredenciales('Ana@Example.com');

    expect(row?.passwordHash).toBe('hash');
    expect(fake.innerJoin).toHaveBeenCalledOnce();
    expect(fake.limit).toHaveBeenCalledWith(1);
  });

  it('buscarActivoPorId devuelve undefined si no hay fila', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([]);
    const repo = createUsuarioRepository(fake.executor);

    await expect(repo.buscarActivoPorId('usuario-1')).resolves.toBeUndefined();
  });
});

describe('usuarioRol repository', () => {
  it('listarAsignacionesActivas devuelve rol y hospital', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([
      { idRol: 'rol-1', rolNombre: 'PACIENTE', idHospital: null },
      { idRol: 'rol-2', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
    ]);
    const repo = createUsuarioRolRepository(fake.executor);

    await expect(repo.listarAsignacionesActivas('usuario-1')).resolves.toEqual([
      { idRol: 'rol-1', rolNombre: 'PACIENTE', idHospital: null },
      { idRol: 'rol-2', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
    ]);
  });
});

describe('permiso repositories', () => {
  it('usuarioPermiso lista nombres directos', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([{ nombre: 'ver_pacientes' }]);
    const repo = createUsuarioPermisoRepository(fake.executor);

    await expect(
      repo.listarPermisosDirectosActivos('usuario-1'),
    ).resolves.toEqual(['ver_pacientes']);
  });

  it('permiso lista nombres por roles y corta si no hay roles', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([{ nombre: 'editar_turnos' }]);
    const repo = createPermisoRepository(fake.executor);

    await expect(repo.listarNombresPorRoles(['rol-1'])).resolves.toEqual([
      'editar_turnos',
    ]);
    await expect(repo.listarNombresPorRoles([])).resolves.toEqual([]);
    expect(fake.select).toHaveBeenCalledOnce();
  });
});

describe('hospital repository', () => {
  it('listarPorIds devuelve hospitales y corta si no hay ids', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([
      {
        id: 'hospital-1',
        nombre: 'Hospital Neuquén',
      },
    ]);
    const repo = createHospitalRepository(fake.executor);

    await expect(repo.listarPorIds(['hospital-1'])).resolves.toEqual([
      {
        id: 'hospital-1',
        nombre: 'Hospital Neuquén',
      },
    ]);
    await expect(repo.listarPorIds([])).resolves.toEqual([]);
    expect(fake.select).toHaveBeenCalledOnce();
  });
});
