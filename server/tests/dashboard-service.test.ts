import { describe, expect, it, vi } from 'vitest';

import { createDashboardService } from '../src/modules/dashboard/dashboard.service.js';
import type { DashboardRepository } from '../src/modules/dashboard/dashboard.repository.js';

function buildRepo(
  overrides: Partial<DashboardRepository> = {},
): DashboardRepository {
  return {
    contarHospitalesActivos: vi.fn().mockResolvedValue(0),
    contarUsuariosActivos: vi.fn().mockResolvedValue(0),
    contarPacientesActivos: vi.fn().mockResolvedValue(0),
    listarHospitalesConEstado: vi.fn().mockResolvedValue([]),
    listarRecientesUsuarios: vi.fn().mockResolvedValue([]),
    listarRecientesHospitales: vi.fn().mockResolvedValue([]),
    listarRecientesPacientes: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

describe('dashboardService.getResumen', () => {
  it('compone indicadores, hospitales y actividad ordenada', async () => {
    const repo = buildRepo({
      contarHospitalesActivos: vi.fn().mockResolvedValue(2),
      contarUsuariosActivos: vi.fn().mockResolvedValue(10),
      contarPacientesActivos: vi.fn().mockResolvedValue(8),
      listarHospitalesConEstado: vi
        .fn()
        .mockResolvedValue([{ id: 'h1', nombre: 'Central', activo: true }]),
      listarRecientesUsuarios: vi
        .fn()
        .mockResolvedValue([{ fecha: new Date('2026-09-27T10:00:00Z') }]),
      listarRecientesHospitales: vi
        .fn()
        .mockResolvedValue([{ fecha: new Date('2026-09-27T12:00:00Z') }]),
      listarRecientesPacientes: vi.fn().mockResolvedValue([]),
    });
    const service = createDashboardService({
      repository: repo,
      actividadLimite: 5,
    });

    await expect(service.getResumen()).resolves.toEqual({
      indicadores: {
        hospitalesActivos: 2,
        usuariosActivos: 10,
        pacientesActivos: 8,
      },
      actividadReciente: [
        {
          tipo: 'hospital',
          descripcion: 'Hospital registrado',
          fecha: '2026-09-27T12:00:00.000Z',
        },
        {
          tipo: 'usuario',
          descripcion: 'Usuario creado',
          fecha: '2026-09-27T10:00:00.000Z',
        },
      ],
      hospitales: [{ id: 'h1', nombre: 'Central', activo: true }],
    });
  });

  it('devuelve actividad vacía si no hay eventos (Review Focus)', async () => {
    const service = createDashboardService({ repository: buildRepo() });
    await expect(service.getResumen()).resolves.toMatchObject({
      indicadores: {
        hospitalesActivos: 0,
        usuariosActivos: 0,
        pacientesActivos: 0,
      },
      actividadReciente: [],
      hospitales: [],
    });
  });

  it('limita la actividad a los eventos más recientes y reenvía el límite', async () => {
    const repo = buildRepo({
      listarRecientesUsuarios: vi
        .fn()
        .mockResolvedValue([
          { fecha: new Date('2026-09-27T10:00:00Z') },
          { fecha: new Date('2026-09-27T14:00:00Z') },
        ]),
      listarRecientesHospitales: vi
        .fn()
        .mockResolvedValue([
          { fecha: new Date('2026-09-27T09:00:00Z') },
          { fecha: new Date('2026-09-27T13:00:00Z') },
        ]),
      listarRecientesPacientes: vi
        .fn()
        .mockResolvedValue([{ fecha: new Date('2026-09-27T11:00:00Z') }]),
    });
    const service = createDashboardService({
      repository: repo,
      actividadLimite: 2,
    });

    const resumen = await service.getResumen();

    expect(resumen.actividadReciente).toEqual([
      {
        tipo: 'usuario',
        descripcion: 'Usuario creado',
        fecha: '2026-09-27T14:00:00.000Z',
      },
      {
        tipo: 'hospital',
        descripcion: 'Hospital registrado',
        fecha: '2026-09-27T13:00:00.000Z',
      },
    ]);
    expect(repo.listarRecientesUsuarios).toHaveBeenCalledWith(2);
    expect(repo.listarRecientesHospitales).toHaveBeenCalledWith(2);
    expect(repo.listarRecientesPacientes).toHaveBeenCalledWith(2);
  });

  it('incluye eventos de paciente con su tipo y descripción', async () => {
    const repo = buildRepo({
      listarRecientesPacientes: vi
        .fn()
        .mockResolvedValue([{ fecha: new Date('2026-09-27T08:00:00Z') }]),
    });
    const service = createDashboardService({ repository: repo });

    const resumen = await service.getResumen();

    expect(resumen.actividadReciente).toEqual([
      {
        tipo: 'paciente',
        descripcion: 'Paciente registrado',
        fecha: '2026-09-27T08:00:00.000Z',
      },
    ]);
  });
});
