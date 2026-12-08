import { describe, expect, it, vi } from 'vitest';

import type { Executor } from '../src/db.js';
import { hospital, paciente, usuario } from '../src/db/schema/index.js';
import { createDashboardRepository } from '../src/modules/dashboard/dashboard.repository.js';

function buildFake(rows: unknown[]) {
  const limit = vi.fn(async () => rows);
  // orderBy debe ser "awaitable" (para listarHospitalesConEstado) y a la vez
  // exponer .limit() (para listarRecientes*).
  const orderBy = vi.fn(() => Object.assign(Promise.resolve(rows), { limit }));
  const where = vi.fn(async () => rows);
  const fromArgs: unknown[] = [];
  const chain: Record<string, unknown> = {};
  chain.where = where;
  chain.orderBy = orderBy;
  chain.limit = limit;
  chain.from = vi.fn((t: unknown) => {
    fromArgs.push(t);
    return chain;
  });
  const select = vi.fn(() => chain);
  return {
    executor: { select } as unknown as Executor,
    orderBy,
    limit,
    where,
    fromArgs,
  };
}

describe('dashboard repository', () => {
  it('devuelve 0 hospitales activos si no hay filas', async () => {
    const fake = buildFake([]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.contarHospitalesActivos()).resolves.toBe(0);
    expect(fake.fromArgs[0]).toBe(hospital);
    expect(fake.where).toHaveBeenCalled();
  });

  it('devuelve el total de usuarios activos', async () => {
    const fake = buildFake([{ total: 7 }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.contarUsuariosActivos()).resolves.toBe(7);
    expect(fake.fromArgs[0]).toBe(usuario);
    expect(fake.where).toHaveBeenCalled();
  });

  it('devuelve el total de pacientes activos', async () => {
    const fake = buildFake([{ total: 3 }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.contarPacientesActivos()).resolves.toBe(3);
    expect(fake.fromArgs[0]).toBe(paciente);
    expect(fake.where).toHaveBeenCalled();
  });

  it('mapea hospitales con activo según fecha_baja', async () => {
    const fake = buildFake([
      { id: 'h1', nombre: 'Central', fechaBaja: null },
      { id: 'h2', nombre: 'Sur', fechaBaja: new Date('2026-01-01') },
    ]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.listarHospitalesConEstado()).resolves.toEqual([
      { id: 'h1', nombre: 'Central', activo: true },
      { id: 'h2', nombre: 'Sur', activo: false },
    ]);
    expect(fake.fromArgs[0]).toBe(hospital);
  });

  it('lista fechas recientes de usuarios usando orderBy+limit', async () => {
    const fecha = new Date('2026-09-27T10:00:00Z');
    const fake = buildFake([{ fecha }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.listarRecientesUsuarios(5)).resolves.toEqual([{ fecha }]);
    expect(fake.orderBy).toHaveBeenCalledOnce();
    expect(fake.limit).toHaveBeenCalledWith(5);
    expect(fake.fromArgs[0]).toBe(usuario);
  });

  it('lista fechas recientes de hospitales usando orderBy+limit', async () => {
    const fecha = new Date('2026-09-27T10:00:00Z');
    const fake = buildFake([{ fecha }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.listarRecientesHospitales(5)).resolves.toEqual([
      { fecha },
    ]);
    expect(fake.orderBy).toHaveBeenCalledOnce();
    expect(fake.limit).toHaveBeenCalledWith(5);
    expect(fake.fromArgs[0]).toBe(hospital);
  });

  it('lista fechas recientes de pacientes usando orderBy+limit', async () => {
    const fecha = new Date('2026-09-27T10:00:00Z');
    const fake = buildFake([{ fecha }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.listarRecientesPacientes(5)).resolves.toEqual([
      { fecha },
    ]);
    expect(fake.orderBy).toHaveBeenCalledOnce();
    expect(fake.limit).toHaveBeenCalledWith(5);
    expect(fake.fromArgs[0]).toBe(paciente);
  });
});
