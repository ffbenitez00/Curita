import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createAuthenticate } from '../src/middleware/authenticate.js';
import {
  createRequireHospitalAccess,
  createRequireRole,
} from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import type { TokenService } from '../src/lib/jwt.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

function buildAuthenticate(
  overrides: {
    verify?: ReturnType<typeof vi.fn>;
    buscarActivoPorId?: ReturnType<typeof vi.fn>;
  } = {},
) {
  const tokenService = {
    sign: vi.fn(),
    verify: overrides.verify ?? vi.fn().mockResolvedValue({ sub: 'usuario-1' }),
  } as unknown as TokenService;
  const usuarioRepository = {
    buscarActivoPorId:
      overrides.buscarActivoPorId ??
      vi.fn().mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
  } as unknown as Pick<UsuarioRepository, 'buscarActivoPorId'>;
  return createAuthenticate({ tokenService, usuarioRepository });
}

describe('requireAuth', () => {
  it('responde 401 UNAUTHENTICATED sin header', async () => {
    const app = express();
    app.get('/privado', buildAuthenticate(), (_req, res) =>
      res.json({ ok: true }),
    );
    app.use(errorHandler);

    const response = await request(app).get('/privado');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('responde 401 UNAUTHENTICATED con token inválido (Review Focus)', async () => {
    const app = express();
    app.get(
      '/privado',
      buildAuthenticate({
        verify: vi.fn().mockRejectedValue(new Error('inválido')),
      }),
      (_req, res) => res.json({ ok: true }),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/privado')
      .set('Authorization', 'Bearer roto');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('pasa y expone usuarioId con un token válido de usuario activo', async () => {
    const app = express();
    app.get('/privado', buildAuthenticate(), (_req, res) =>
      res.json(res.locals.auth),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/privado')
      .set('Authorization', 'Bearer valido');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ usuarioId: 'usuario-1' });
  });

  it('responde 401 si el usuario está inactivo o no existe', async () => {
    const app = express();
    app.get(
      '/privado',
      buildAuthenticate({
        buscarActivoPorId: vi.fn().mockResolvedValue(undefined),
      }),
      (_req, res) => res.json({ ok: true }),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/privado')
      .set('Authorization', 'Bearer valido');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});

function buildAuthApp(handler: express.RequestHandler) {
  const app = express();
  app.get(
    '/x{/:hospitalId}',
    (_req, res, next) => {
      res.locals.auth = { usuarioId: 'usuario-1' };
      next();
    },
    handler,
    (_req, res) => res.json({ ok: true }),
  );
  app.use(errorHandler);
  return app;
}

describe('requireRole', () => {
  it('deja pasar si el usuario tiene uno de los roles', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([
          { idRol: 'r', rolNombre: 'MEDICO', idHospital: 'h' },
        ]),
    };
    const app = buildAuthApp(createRequireRole(repo)(['MEDICO']));

    const response = await request(app).get('/x').set('X-Rol-Activo', 'r:h');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it('responde 403 FORBIDDEN si no tiene el rol', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([
          { idRol: 'r', rolNombre: 'PACIENTE', idHospital: null },
        ]),
    };
    const app = buildAuthApp(createRequireRole(repo)(['SUPER_ADMIN']));

    const response = await request(app)
      .get('/x')
      .set('X-Rol-Activo', 'r:global');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });
});

describe('requireHospitalAccess', () => {
  it('responde 403 si el hospital no está en las asignaciones (Review Focus)', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([
          { idRol: 'r', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
        ]),
    };
    const app = buildAuthApp(createRequireHospitalAccess(repo)());

    const response = await request(app)
      .get('/x/hospital-9')
      .set('X-Rol-Activo', 'r:hospital-1');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('deja pasar y expone hospitalId si tiene acceso', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([
          { idRol: 'r', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
        ]),
    };
    const handler = createRequireHospitalAccess(repo)();
    const app = express();
    app.get(
      '/x/:hospitalId',
      (_req, res, next) => {
        res.locals.auth = { usuarioId: 'usuario-1' };
        next();
      },
      handler,
      (_req, res) => res.json(res.locals.hospitalId),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/x/hospital-1')
      .set('X-Rol-Activo', 'r:hospital-1');

    expect(response.status).toBe(200);
    expect(response.body).toBe('hospital-1');
  });
});
