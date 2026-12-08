import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import type { Actor } from '../src/middleware/authorize.js';
import type { UsuarioService } from '../src/modules/usuario/usuario.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const USUARIO = '22222222-2222-4222-8222-222222222222';

const pass: express.RequestHandler = (_req, _res, next) => next();

/** Escribe el actor igual que `usuarioRequireHospital` en produccion. */
const conActor: express.RequestHandler = (_req, res, next) => {
  res.locals.actor = {
    usuarioId: USUARIO,
    idPersona: null,
    roles: ['HOSPITAL_ADMIN'],
    rolesGlobal: [],
    idHospitalActivo: HOSPITAL,
  } satisfies Actor;
  next();
};

function buildService(): UsuarioService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtener: vi.fn().mockResolvedValue({ id: USUARIO }),
    crear: vi.fn().mockResolvedValue({ id: USUARIO }),
    actualizar: vi.fn().mockResolvedValue(undefined),
    agregarRol: vi.fn().mockResolvedValue(undefined),
    quitarRol: vi.fn().mockResolvedValue(undefined),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    reactivar: vi.fn().mockResolvedValue(undefined),
    resetearPassword: vi.fn().mockResolvedValue(undefined),
  } as unknown as UsuarioService;
}

/**
 * `requirePermisoCon` monta el middleware real con repos fakes: quitar un
 * permiso de la lista simula el rol del actor sin esa fila en `permiso_rol`.
 * El gate de rol (`conActor`) pasa siempre, asi que un 403 viene del permiso.
 */
function app(permisos: string[], service = buildService()) {
  return createApp({
    usuarioService: service,
    authenticate: pass,
    usuarioRequireHospital: conActor,
    usuarioRequireSuperAdminGlobal: pass,
    requirePermiso: requirePermisoCon(permisos),
  });
}

const CUERPO_CREAR = {
  nombre: 'Ana',
  apellido: 'Perez',
  numeroDocumento: '30111222',
  sexo: 'Femenino',
  email: 'ana@curita.com',
  password: 'Secreta1234',
  passwordConfirmacion: 'Secreta1234',
  roles: [{ rol: 'RECEPCIONISTA', idHospital: HOSPITAL }],
};

describe('permisos de usuarios (createRequirePermiso)', () => {
  // Vista activa del actor fake de `requirePermisoCon` (MEDICO en h1).
  const VISTA_ACTIVA = 'rol-r1:h1';

  it('GET /usuarios responde 200 con usuarios.ver', async () => {
    const service = buildService();
    const res = await request(app(['usuarios.ver'], service))
      .get(`/usuarios?hospitalId=${HOSPITAL}`)
      .set('X-Rol-Activo', VISTA_ACTIVA);

    expect(res.status).toBe(200);
    expect(service.listar).toHaveBeenCalled();
  });

  it('GET /usuarios responde 403 sin usuarios.ver (rol pasa, permiso falta)', async () => {
    const service = buildService();
    const res = await request(app([], service))
      .get(`/usuarios?hospitalId=${HOSPITAL}`)
      .set('X-Rol-Activo', VISTA_ACTIVA);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('POST /usuarios exige usuarios.crear, no usuarios.ver', async () => {
    const conLectura = buildService();
    const sinCrear = await request(app(['usuarios.ver'], conLectura))
      .post('/usuarios')
      .set('X-Rol-Activo', VISTA_ACTIVA)
      .send(CUERPO_CREAR);

    expect(sinCrear.status).toBe(403);
    expect(sinCrear.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(conLectura.crear).not.toHaveBeenCalled();

    const conCrear = buildService();
    const ok = await request(app(['usuarios.crear'], conCrear))
      .post('/usuarios')
      .set('X-Rol-Activo', VISTA_ACTIVA)
      .send(CUERPO_CREAR);

    expect(ok.status).toBe(201);
    expect(conCrear.crear).toHaveBeenCalled();
  });

  it('POST /usuarios/:id/baja exige usuarios.dar_de_baja', async () => {
    const service = buildService();
    const sinPermiso = await request(
      app(['usuarios.ver', 'usuarios.editar'], service),
    )
      .post(`/usuarios/${USUARIO}/baja`)
      .set('X-Rol-Activo', VISTA_ACTIVA);

    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.darDeBaja).not.toHaveBeenCalled();

    const ok = await request(app(['usuarios.dar_de_baja'], service))
      .post(`/usuarios/${USUARIO}/baja`)
      .set('X-Rol-Activo', VISTA_ACTIVA);

    expect(ok.status).toBe(204);
    expect(service.darDeBaja).toHaveBeenCalled();
  });

  it('POST /usuarios/:id/roles exige usuarios.gestionar_roles', async () => {
    const service = buildService();
    const res = await request(app(['usuarios.ver'], service))
      .post(`/usuarios/${USUARIO}/roles`)
      .set('X-Rol-Activo', VISTA_ACTIVA)
      .send({ rol: 'RECEPCIONISTA' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.agregarRol).not.toHaveBeenCalled();
  });

  it('POST /usuarios/:id/reset-password exige usuarios.editar', async () => {
    const cuerpo = {
      password: 'Temporal1234',
      passwordConfirmacion: 'Temporal1234',
    };

    const service = buildService();
    const sinPermiso = await request(
      app(['usuarios.ver', 'usuarios.gestionar_roles'], service),
    )
      .post(`/usuarios/${USUARIO}/reset-password`)
      .set('X-Rol-Activo', VISTA_ACTIVA)
      .send(cuerpo);

    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.resetearPassword).not.toHaveBeenCalled();

    const ok = await request(app(['usuarios.editar'], service))
      .post(`/usuarios/${USUARIO}/reset-password`)
      .set('X-Rol-Activo', VISTA_ACTIVA)
      .send(cuerpo);

    expect(ok.status).toBe(204);
    expect(service.resetearPassword).toHaveBeenCalledWith(
      expect.objectContaining({ usuarioId: USUARIO }),
      USUARIO,
      { password: cuerpo.password },
    );
  });

  it('POST /usuarios/:id/reset-password valida las contraseñas', async () => {
    const service = buildService();
    const res = await request(app(['usuarios.editar'], service))
      .post(`/usuarios/${USUARIO}/reset-password`)
      .set('X-Rol-Activo', VISTA_ACTIVA)
      .send({ password: 'Temporal1234', passwordConfirmacion: 'Otra1234' });

    expect(res.status).toBe(400);
    expect(service.resetearPassword).not.toHaveBeenCalled();
  });
});
