import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../src/middleware/error-handler.js';
import {
  createRequireRolAsignadoIA,
  ROL_IA_LOTES,
  ROL_IA_REDACCION,
} from '../src/modules/ia/ia.roles.middleware.js';

function appCon(rolesAsignados: string[], conAuth = true) {
  const listarAsignacionesActivas = vi.fn().mockResolvedValue(
    rolesAsignados.map((rolNombre) => ({
      idRol: `rol-${rolNombre}`,
      rolNombre,
      idHospital: null,
    })),
  );
  const requireRol = createRequireRolAsignadoIA({
    listarAsignacionesActivas,
  });
  const conSesion: express.RequestHandler = (_req, res, next) => {
    res.locals.auth = conAuth ? { usuarioId: 'u1' } : undefined;
    next();
  };
  const app = express();
  app.get('/redaccion', conSesion, requireRol(ROL_IA_REDACCION), (_req, res) =>
    res.json({ ok: true }),
  );
  app.get('/lotes', conSesion, requireRol(ROL_IA_LOTES), (_req, res) =>
    res.json({ ok: true }),
  );
  app.use(errorHandler);
  return { app, listarAsignacionesActivas };
}

describe('gate de roles asignados para IA', () => {
  it('habilita redacción con MEDICO asignado, sin mirar el rol activo', async () => {
    const { app, listarAsignacionesActivas } = appCon(['PACIENTE', 'MEDICO']);

    const respuesta = await request(app).get('/redaccion');

    expect(respuesta.status).toBe(200);
    expect(listarAsignacionesActivas).toHaveBeenCalledWith('u1');
  });

  it('habilita imágenes de lotes solo con FARMACEUTA asignado', async () => {
    const { app } = appCon(['HOSPITAL_ADMIN', 'FARMACEUTA']);

    expect((await request(app).get('/lotes')).status).toBe(200);
    expect((await request(app).get('/redaccion')).status).toBe(403);
  });

  it('rechaza a PACIENTE en ambas features y sin sesión', async () => {
    const { app } = appCon(['PACIENTE']);

    expect((await request(app).get('/redaccion')).body.error.code).toBe(
      'PERMISO_INSUFICIENTE',
    );
    expect((await request(app).get('/lotes')).body.error.code).toBe(
      'PERMISO_INSUFICIENTE',
    );

    const sinSesion = appCon(['MEDICO', 'FARMACEUTA'], false);
    expect((await request(sinSesion.app).get('/redaccion')).status).toBe(401);
  });
});
