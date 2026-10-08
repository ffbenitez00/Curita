import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { PermisoService } from '../src/modules/permiso/permiso.service.js';

const ROL = '44444444-4444-4444-8444-444444444444';
const PERMISO_A = '55555555-5555-4555-8555-555555555555';

function buildService(overrides: Partial<PermisoService> = {}): PermisoService {
  return {
    listarRoles: vi.fn().mockResolvedValue({
      items: [
        {
          id: ROL,
          nombre: 'HOSPITAL_ADMIN',
          descripcion: 'Administración de un hospital',
          permisos: ['usuarios.ver'],
        },
      ],
    }),
    listarPermisos: vi.fn().mockResolvedValue({
      items: [
        { id: PERMISO_A, nombre: 'usuarios.ver', descripcion: 'Ver usuarios.' },
      ],
    }),
    reemplazarPermisosDeRol: vi.fn().mockResolvedValue(undefined),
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
const unauthorized = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

function app(
  service = buildService(),
  requireAdmin: express.RequestHandler = pass,
  requireSuperAdmin: express.RequestHandler = pass,
  authenticate: express.RequestHandler = pass,
) {
  return createApp({
    permisoService: service,
    permisoRequireAdmin: requireAdmin,
    permisoRequireSuperAdmin: requireSuperAdmin,
    authenticate,
    requirePermiso: () => pass,
  });
}

describe('GET /roles', () => {
  it('responde 200 con los roles y sus permisos', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/roles');

    expect(res.status).toBe(200);
    expect(res.body.items[0].permisos).toEqual(['usuarios.ver']);
    expect(service.listarRoles).toHaveBeenCalled();
  });

  it('responde 401 sin token', async () => {
    const res = await request(
      app(buildService(), pass, pass, unauthorized),
    ).get('/roles');

    expect(res.status).toBe(401);
  });

  it('responde 403 sin rol de administracion', async () => {
    const service = buildService();
    const res = await request(app(service, forbidden)).get('/roles');

    expect(res.status).toBe(403);
    expect(service.listarRoles).not.toHaveBeenCalled();
  });
});

describe('GET /permisos', () => {
  it('responde 200 con el catalogo', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/permisos');

    expect(res.status).toBe(200);
    expect(res.body.items[0].nombre).toBe('usuarios.ver');
  });

  it('lo puede leer un administrador de hospital', async () => {
    // El catalogo es global: leer no necesita el SUPER_ADMIN global.
    const service = buildService();
    const res = await request(app(service, pass, forbidden)).get('/permisos');

    expect(res.status).toBe(200);
  });
});

describe('PUT /roles/:id/permisos', () => {
  it('responde 204 y reemplaza el conjunto', async () => {
    const service = buildService();
    const res = await request(app(service))
      .put(`/roles/${ROL}/permisos`)
      .send({ permisos: [PERMISO_A] });

    expect(res.status).toBe(204);
    expect(service.reemplazarPermisosDeRol).toHaveBeenCalledWith(ROL, {
      permisos: [PERMISO_A],
    });
  });

  it('acepta un array vacio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .put(`/roles/${ROL}/permisos`)
      .send({ permisos: [] });

    expect(res.status).toBe(204);
    expect(service.reemplazarPermisosDeRol).toHaveBeenCalledWith(ROL, {
      permisos: [],
    });
  });

  it('responde 403 sin el SUPER_ADMIN global', async () => {
    // `permiso_rol` no tiene `id_hospital`: escribir cambia los permisos de
    // todos los hospitales, asi que un HOSPITAL_ADMIN no puede.
    const service = buildService();
    const res = await request(app(service, pass, forbidden))
      .put(`/roles/${ROL}/permisos`)
      .send({ permisos: [] });

    expect(res.status).toBe(403);
    expect(service.reemplazarPermisosDeRol).not.toHaveBeenCalled();
  });

  it('responde 400 sin el campo permisos', async () => {
    const service = buildService();
    const res = await request(app(service))
      .put(`/roles/${ROL}/permisos`)
      .send({});

    expect(res.status).toBe(400);
    expect(service.reemplazarPermisosDeRol).not.toHaveBeenCalled();
  });

  it('responde 400 con un permiso que no es uuid', async () => {
    const service = buildService();
    const res = await request(app(service))
      .put(`/roles/${ROL}/permisos`)
      .send({ permisos: ['no-es-uuid'] });

    expect(res.status).toBe(400);
    expect(service.reemplazarPermisosDeRol).not.toHaveBeenCalled();
  });

  it('responde 400 con un id de rol que no es uuid', async () => {
    const service = buildService();
    const res = await request(app(service))
      .put('/roles/no-es-uuid/permisos')
      .send({ permisos: [] });

    expect(res.status).toBe(400);
    expect(service.reemplazarPermisosDeRol).not.toHaveBeenCalled();
  });

  it('responde 404 si el rol no existe', async () => {
    const service = buildService({
      reemplazarPermisosDeRol: vi
        .fn()
        .mockRejectedValue(
          new AppError(404, 'ROL_NO_ENCONTRADO', 'El rol no existe.'),
        ),
    });
    const res = await request(app(service))
      .put(`/roles/${ROL}/permisos`)
      .send({ permisos: [] });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROL_NO_ENCONTRADO');
  });
});
