import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { DashboardService } from '../src/modules/dashboard/dashboard.service.js';

const resumen = {
  indicadores: {
    hospitalesActivos: 1,
    usuariosActivos: 2,
    pacientesActivos: 3,
  },
  actividadReciente: [],
  hospitales: [],
};

function buildService(
  overrides: Partial<DashboardService> = {},
): DashboardService {
  return { getResumen: vi.fn().mockResolvedValue(resumen), ...overrides };
}
const pass = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next();
const forbidden = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) =>
  next(
    new AppError(
      403,
      'FORBIDDEN',
      'No tenés autorización para realizar esta operación.',
    ),
  );
const unauthorized = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

describe('GET /dashboard/resumen', () => {
  it('responde 200 con el resumen', async () => {
    const app = createApp({
      dashboardService: buildService(),
      authenticate: pass,
      dashboardRequireRole: pass,
    });
    const res = await request(app).get('/dashboard/resumen');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(resumen);
  });

  it('responde 403 sin rol SUPER_ADMIN', async () => {
    const app = createApp({
      dashboardService: buildService(),
      authenticate: pass,
      dashboardRequireRole: forbidden,
    });
    const res = await request(app).get('/dashboard/resumen');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('responde 401 sin token (Review Focus)', async () => {
    const app = createApp({
      dashboardService: buildService(),
      authenticate: unauthorized,
      dashboardRequireRole: pass,
    });
    const res = await request(app).get('/dashboard/resumen');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
