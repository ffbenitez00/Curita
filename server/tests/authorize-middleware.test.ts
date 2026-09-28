import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createRequireGlobalRole } from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function appWith(
  rolNombre: string | null,
  idHospital: string | null,
  conAuth = true,
) {
  const repo = {
    listarAsignacionesActivas: vi
      .fn()
      .mockResolvedValue(
        rolNombre ? [{ idRol: 'r1', rolNombre, idHospital }] : [],
      ),
  } as unknown as UsuarioRolRepository;
  const app = express();
  app.get(
    '/x',
    (_req, res, next) => {
      if (conAuth) {
        res.locals.auth = { usuarioId: 'u1' };
      }
      next();
    },
    createRequireGlobalRole(repo)(['SUPER_ADMIN']),
    (_req, res) => res.json({ ok: true }),
  );
  app.use(errorHandler);
  return app;
}

describe('createRequireGlobalRole', () => {
  it('permite SUPER_ADMIN global', async () => {
    const res = await request(appWith('SUPER_ADMIN', null)).get('/x');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('rechaza 403 si el rol está asignado a un hospital', async () => {
    const res = await request(appWith('SUPER_ADMIN', 'hospital-1')).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 si el rol global no está permitido', async () => {
    const res = await request(appWith('HOSPITAL_ADMIN', null)).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 sin asignaciones', async () => {
    const res = await request(appWith(null, null)).get('/x');
    expect(res.status).toBe(403);
  });

  it('rechaza 403 si falta res.locals.auth', async () => {
    const res = await request(appWith('SUPER_ADMIN', null, false)).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
