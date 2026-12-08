import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { AuditoriaService } from '../src/modules/auditoria/auditoria.service.js';

const UUID = '11111111-1111-4111-8111-111111111111';

function buildService(
  overrides: Partial<AuditoriaService> = {},
): AuditoriaService {
  return {
    registrar: vi.fn().mockResolvedValue(undefined),
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtener: vi.fn().mockResolvedValue({ id: UUID }),
    ...overrides,
  };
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

const conActor: express.RequestHandler = (_req, res, next) => {
  res.locals.actor = {
    usuarioId: 'u1',
    idPersona: 'p1',
    roles: ['AUDITOR'],
    rolesGlobal: ['AUDITOR'],
    idHospitalActivo: null,
  };
  next();
};

function app(
  service = buildService(),
  requirePermiso: RequirePermiso = () => pass,
) {
  return createApp({
    auditoriaService: service,
    auditoriaRequireActor: conActor,
    authenticate: pass,
    requirePermiso,
  });
}

describe('GET /auditoria', () => {
  it('responde 200 con la pagina por defecto', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/auditoria');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['AUDITOR'] }),
      expect.objectContaining({ limit: 20, offset: 0 }),
    );
  });

  it('pasa filtros, orden y paginacion al service', async () => {
    const service = buildService();
    await request(app(service)).get(
      `/auditoria?pagina=2&porPagina=10&modulo=estudios&accion=crear&orden=hospital&direccion=asc&idHospital=${UUID}`,
    );

    expect(service.listar).toHaveBeenCalledWith(expect.anything(), {
      idHospital: UUID,
      idUsuario: undefined,
      modulo: 'estudios',
      accion: 'crear',
      entidad: undefined,
      idEntidad: undefined,
      search: undefined,
      fechaDesde: undefined,
      fechaHasta: undefined,
      orden: 'hospital',
      direccion: 'asc',
      limit: 10,
      offset: 10,
    });
  });

  it('responde 400 con un orden no soportado', async () => {
    const res = await request(app()).get('/auditoria?orden=password');

    expect(res.status).toBe(400);
  });

  it('responde 400 con una fecha invalida', async () => {
    const res = await request(app()).get('/auditoria?fechaDesde=ayer');

    expect(res.status).toBe(400);
  });

  it('responde 403 sin autorizacion', async () => {
    const res = await request(app(buildService(), () => forbidden)).get(
      '/auditoria',
    );

    expect(res.status).toBe(403);
  });
});

describe('GET /auditoria/:id', () => {
  it('responde 200 con el evento', async () => {
    const service = buildService();
    const res = await request(app(service)).get(`/auditoria/${UUID}`);

    expect(res.status).toBe(200);
    expect(service.obtener).toHaveBeenCalledWith(expect.anything(), UUID);
  });

  it('responde 400 con un id que no es uuid', async () => {
    const res = await request(app()).get('/auditoria/no-es-uuid');

    expect(res.status).toBe(400);
  });
});
