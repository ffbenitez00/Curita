import { describe, expect, it, vi } from 'vitest';

import type { Executor } from '../src/db.js';
import { createPacienteRepository } from '../src/modules/paciente/paciente.repository.js';
import { createRolRepository } from '../src/modules/rol/rol.repository.js';
import { createUsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function buildFakeExecutor() {
  // Cada eslabon de la cadena de drizzle es awaitable y ademas expone `limit`,
  // igual que el query builder real. `state.rows` es lo que resuelve la
  // consulta; `limit` se puede sobreescribir por test.
  const state: { rows: unknown[] } = { rows: [] };
  const limit = vi.fn(async () => state.rows);
  const query = () => {
    const promise = Promise.resolve(state.rows) as Promise<unknown[]> & {
      limit: typeof limit;
    };
    promise.limit = limit;
    return promise;
  };

  const where = vi.fn(query);
  const innerJoin = vi.fn(() => ({ where }));
  const from = vi.fn(() => ({ where, innerJoin }));
  const select = vi.fn(() => ({ from }));

  const returning = vi.fn(async () => [] as unknown[]);
  const onConflictDoUpdate = vi.fn(() => ({ returning }));
  const values = vi.fn(() => ({ returning, onConflictDoUpdate }));
  const insert = vi.fn(() => ({ values }));

  const executor = { select, insert } as unknown as Executor;

  return {
    executor,
    state,
    select,
    from,
    where,
    limit,
    innerJoin,
    insert,
    values,
    onConflictDoUpdate,
    returning,
  };
}

describe('createRolRepository.buscarPorNombre', () => {
  it('devuelve la fila seleccionada e invoca la cadena de consulta', async () => {
    const fake = buildFakeExecutor();
    fake.limit.mockResolvedValue([{ id: 'rol-paciente' }]);

    const repo = createRolRepository(fake.executor);

    await expect(repo.buscarPorNombre('PACIENTE')).resolves.toEqual({
      id: 'rol-paciente',
    });
    expect(fake.select).toHaveBeenCalledOnce();
    expect(fake.from).toHaveBeenCalledOnce();
    expect(fake.where).toHaveBeenCalledOnce();
    expect(fake.limit).toHaveBeenCalledWith(1);
  });

  it('devuelve undefined cuando no existe el rol', async () => {
    const fake = buildFakeExecutor();
    fake.limit.mockResolvedValue([]);

    const repo = createRolRepository(fake.executor);

    await expect(repo.buscarPorNombre('PACIENTE')).resolves.toBeUndefined();
  });
});

describe('createUsuarioRolRepository.asignar', () => {
  it('pasa los valores exactos a insert().values()', async () => {
    const fake = buildFakeExecutor();
    const repo = createUsuarioRolRepository(fake.executor);

    await repo.asignar({
      idUsuario: 'usuario-1',
      idRol: 'rol-paciente',
      idHospital: null,
    });

    expect(fake.insert).toHaveBeenCalledOnce();
    expect(fake.values).toHaveBeenCalledWith({
      idUsuario: 'usuario-1',
      idRol: 'rol-paciente',
      idHospital: null,
    });
  });
});

describe('createPacienteRepository.crear', () => {
  it('inserta obra_social nula y devuelve personaId', async () => {
    const fake = buildFakeExecutor();
    fake.returning.mockResolvedValue([{ personaId: 'persona-1' }]);

    const repo = createPacienteRepository(fake.executor);

    await expect(repo.crear({ personaId: 'persona-1' })).resolves.toEqual({
      personaId: 'persona-1',
    });
    expect(fake.insert).toHaveBeenCalledOnce();
    expect(fake.values).toHaveBeenCalledWith({
      idPersona: 'persona-1',
      obraSocial: null,
    });
  });
});

describe('createPacienteRepository.asegurarActivo', () => {
  it('hace upsert de la ficha y devuelve personaId', async () => {
    const fake = buildFakeExecutor();
    fake.returning.mockResolvedValue([{ personaId: 'persona-1' }]);

    const repo = createPacienteRepository(fake.executor);

    await expect(repo.asegurarActivo('persona-1')).resolves.toEqual({
      personaId: 'persona-1',
    });
    expect(fake.values).toHaveBeenCalledWith({ idPersona: 'persona-1' });
    expect(fake.onConflictDoUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        set: expect.objectContaining({ fechaBaja: null }),
      }),
    );
  });
});

describe('createPacienteRepository.buscarPorUsuario', () => {
  it('busca por id de usuario con innerJoin y devuelve idPersona', async () => {
    const fake = buildFakeExecutor();
    fake.state.rows = [{ idPersona: 'persona-1' }];

    const repo = createPacienteRepository(fake.executor);

    await expect(repo.buscarPorUsuario('usuario-1')).resolves.toEqual({
      idPersona: 'persona-1',
    });
    expect(fake.select).toHaveBeenCalledOnce();
    expect(fake.from).toHaveBeenCalledOnce();
    // `paciente` no tiene id de usuario: el join con `usuario` es obligatorio.
    expect(fake.innerJoin).toHaveBeenCalledOnce();
    expect(fake.where).toHaveBeenCalledOnce();
  });

  it('devuelve undefined si el usuario no tiene ficha de paciente', async () => {
    const fake = buildFakeExecutor();

    const repo = createPacienteRepository(fake.executor);

    await expect(repo.buscarPorUsuario('usuario-1')).resolves.toBeUndefined();
  });
});
