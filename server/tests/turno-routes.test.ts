import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import {
  ROLES_TURNO_ADMIN,
  ROLES_TURNO_ESTADO,
  ROLES_TURNO_LECTURA,
  ROLES_TURNO_VISITA,
} from '../src/modules/turno/turno.dependencies.js';
import type { TurnoService } from '../src/modules/turno/turno.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const UUID = '22222222-2222-4222-8222-222222222222';

function buildService(overrides: Partial<TurnoService> = {}): TurnoService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: 't1' }),
    registrarEstado: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'en_revision',
      idUsuario: 'u1',
      idPaciente: null,
      idConsultorio: null,
      fecha: '2026-03-01T00:00:00.000Z',
    }),
    registrarVisita: vi.fn().mockResolvedValue({ id: 'v1' }),
    listarConsultorios: vi.fn().mockResolvedValue([]),
    crearConsultorio: vi.fn().mockResolvedValue({ id: 'c1' }),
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

/** El middleware real escribe el actor; estos middlewares hacen lo mismo. */
function enHospital(idHospital: string | null): express.RequestHandler {
  return (_req, res, next) => {
    res.locals.actor = {
      usuarioId: 'u1',
      idPersona: 'p9',
      roles: ['MEDICO'],
      idHospitalActivo: idHospital,
    };
    next();
  };
}

function app(
  service = buildService(),
  requireHospital: express.RequestHandler = enHospital(HOSPITAL),
  requireAdmin: express.RequestHandler = pass,
  authenticate: express.RequestHandler = pass,
  requireEstado: express.RequestHandler = enHospital(HOSPITAL),
  requireVisita: express.RequestHandler = enHospital(HOSPITAL),
  requirePermiso: RequirePermiso = () => pass,
) {
  return createApp({
    turnoService: service,
    authenticate,
    requirePermiso,
    turnoRequireHospital: requireHospital,
    turnoRequireAdmin: requireAdmin,
    turnoRequireEstado: requireEstado,
    turnoRequireVisita: requireVisita,
  });
}

const CUERPO = {
  hospitalId: HOSPITAL,
  idPersona: UUID,
  idEspecialidad: UUID,
  fecha: '2026-03-10',
  horaInicio: '09:00',
  horaFin: '10:00',
};

describe('GET /turnos', () => {
  it('responde 200 con pagina y porPagina por defecto', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({
        fecha: '2026-03-10',
        pagina: 1,
        porPagina: 50,
      }),
      // `requirePermiso` de la base no escribe permisos: el controller pasa [].
      [],
    );
  });

  it('responde 400 con fecha de formato invalido', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/turnos?hospitalId=${HOSPITAL}&fecha=10-03-2026`,
    );

    expect(res.status).toBe(400);
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('responde 400 antes que 403 si falta hospitalId', async () => {
    // El orden de middlewares importa: validacion primero.
    const res = await request(app(buildService(), forbidden)).get(
      '/turnos?fecha=2026-03-10',
    );

    expect(res.status).toBe(400);
  });

  it('responde 403 sin hospital asignado', async () => {
    const service = buildService();
    const res = await request(app(service, forbidden)).get(
      `/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('responde 401 sin token', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, unauthorized),
    ).get(`/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`);

    expect(res.status).toBe(401);
  });
});

describe('POST /turnos', () => {
  it('responde 201 con el id del turno', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/turnos').send(CUERPO);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 't1' });
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ horaInicio: '09:00', horaFin: '10:00' }),
    );
  });

  it('responde 400 si horaFin es anterior a horaInicio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos')
      .send({ ...CUERPO, horaFin: '08:00' });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('responde 400 si las horas son iguales', async () => {
    const res = await request(app())
      .post('/turnos')
      .send({ ...CUERPO, horaFin: '09:00' });

    expect(res.status).toBe(400);
  });

  it('responde 400 con hora de formato invalido', async () => {
    const res = await request(app())
      .post('/turnos')
      .send({ ...CUERPO, horaInicio: '9am' });

    expect(res.status).toBe(400);
  });

  it('responde 400 si falta hospitalId', async () => {
    const sinHospital: Record<string, unknown> = { ...CUERPO };
    delete sinHospital.hospitalId;

    const res = await request(app()).post('/turnos').send(sinHospital);

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos/:id/estados', () => {
  it('responde 201 con el estado registrado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });

    expect(res.status).toBe(201);
    expect(service.registrarEstado).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({
        idTurno: UUID,
        estado: 'en_espera',
      }),
    );
  });

  it('responde 400 con estado desconocido', async () => {
    const res = await request(app())
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'inventado' });

    expect(res.status).toBe(400);
  });

  it('responde 400 con id que no es uuid', async () => {
    const res = await request(app())
      .post('/turnos/no-es-uuid/estados')
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });

    expect(res.status).toBe(400);
  });

  // La lista de roles de esta ruta no incluye PACIENTE: un paciente asignado al
  // hospital no puede avanzar el turno de nadie por la maquina de estados.
  it('rechaza a un PACIENTE con 403 aunque tenga el hospital asignado', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, pass, forbidden),
    )
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });

    expect(res.status).toBe(403);
    expect(service.registrarEstado).not.toHaveBeenCalled();
  });

  it('no consulta al servicio si el rol no alcanza', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, pass, forbidden),
    )
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'solicitado', idPaciente: UUID });

    expect(res.status).toBe(403);
    expect(service.registrarEstado).not.toHaveBeenCalled();
  });
});

describe('POST /turnos/:id/visitas', () => {
  it('responde 201 con el id de la visita', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/turnos/${UUID}/visitas`)
      .send({
        hospitalId: HOSPITAL,
        idPaciente: UUID,
        numeroEstadoTurno: 5,
        observacion: 'Control',
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'v1' });
    expect(service.registrarVisita).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ idTurno: UUID, numeroEstadoTurno: 5 }),
    );
  });

  it('responde 400 con numeroEstadoTurno cero', async () => {
    const res = await request(app())
      .post(`/turnos/${UUID}/visitas`)
      .send({ hospitalId: HOSPITAL, idPaciente: UUID, numeroEstadoTurno: 0 });

    expect(res.status).toBe(400);
  });

  // Una `visita` lleva diagnostico: escribirla es una accion clinica, no algo que
  // un PACIENTE pueda hacer sobre su propio turno.
  it('rechaza a un PACIENTE con 403', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, pass, pass, forbidden),
    )
      .post(`/turnos/${UUID}/visitas`)
      .send({ hospitalId: HOSPITAL, idPaciente: UUID, numeroEstadoTurno: 5 });

    expect(res.status).toBe(403);
    expect(service.registrarVisita).not.toHaveBeenCalled();
  });
});

// Los tests de arriba inyectan el middleware, asi que prueban el cableado pero no
// la lista de roles real. Estos pinan los valores que la app usa en produccion.
describe('listas de roles de turno', () => {
  it('la lectura incluye PACIENTE, que consulta sus propios turnos', () => {
    expect(ROLES_TURNO_LECTURA).toContain('PACIENTE');
  });

  it('mover el estado de un turno excluye a PACIENTE', () => {
    expect(ROLES_TURNO_ESTADO).not.toContain('PACIENTE');
  });

  it('registrar una visita excluye a PACIENTE', () => {
    expect(ROLES_TURNO_VISITA).not.toContain('PACIENTE');
  });

  it('cualquier escritura incluye a SUPER_ADMIN y HOSPITAL_ADMIN', () => {
    for (const roles of [ROLES_TURNO_ESTADO, ROLES_TURNO_VISITA]) {
      expect(roles).toContain('SUPER_ADMIN');
      expect(roles).toContain('HOSPITAL_ADMIN');
    }
  });

  it('la recepcionista puede pedir un turno pero no registrar la visita', () => {
    expect(ROLES_TURNO_ESTADO).toContain('RECEPCIONISTA');
    expect(ROLES_TURNO_VISITA).not.toContain('RECEPCIONISTA');
  });

  it('solo HOSPITAL_ADMIN y SUPER_ADMIN dan de alta consultorios', () => {
    expect([...ROLES_TURNO_ADMIN].sort()).toEqual([
      'HOSPITAL_ADMIN',
      'SUPER_ADMIN',
    ]);
  });
});

describe('/consultorios', () => {
  it('GET responde 200 con la lista', async () => {
    const consultorios = [{ id: 'c1', numero: 1, idHospital: HOSPITAL }];
    const service = buildService({
      listarConsultorios: vi.fn().mockResolvedValue(consultorios),
    });

    const res = await request(app(service)).get(
      `/consultorios?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual(consultorios);
    expect(service.listarConsultorios).toHaveBeenCalledWith(
      expect.objectContaining({ idHospitalActivo: HOSPITAL }),
    );
  });

  it('GET responde 400 sin hospitalId', async () => {
    const res = await request(app()).get('/consultorios');

    expect(res.status).toBe(400);
  });

  it('POST responde 201 con el id del consultorio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/consultorios')
      .send({ hospitalId: HOSPITAL, numero: 3 });

    expect(res.status).toBe(201);
    expect(service.crearConsultorio).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ numero: 3 }),
    );
  });

  it('POST responde 403 sin rol de administracion', async () => {
    const service = buildService();
    const res = await request(app(service, enHospital(HOSPITAL), forbidden))
      .post('/consultorios')
      .send({ hospitalId: HOSPITAL, numero: 3 });

    expect(res.status).toBe(403);
    expect(service.crearConsultorio).not.toHaveBeenCalled();
  });

  it('POST responde 400 con numero cero', async () => {
    const res = await request(app())
      .post('/consultorios')
      .send({ hospitalId: HOSPITAL, numero: 0 });

    expect(res.status).toBe(400);
  });
});

describe('permisos de turnos (createRequirePermiso)', () => {
  /**
   * `requirePermisoCon` monta el middleware real con repos fakes: quitar un
   * permiso de la lista simula el rol del actor sin esa fila en `permiso_rol`.
   * El gate de rol (`enHospital`) pasa en todos los casos: si igual hay 403,
   * mando el permiso y no el rol.
   */
  function appConPermisos(permisos: string[], service = buildService()) {
    return createApp({
      turnoService: service,
      authenticate: pass,
      requirePermiso: requirePermisoCon(permisos),
      turnoRequireHospital: enHospital(HOSPITAL),
      turnoRequireAdmin: pass,
      turnoRequireEstado: enHospital(HOSPITAL),
      turnoRequireVisita: enHospital(HOSPITAL),
    });
  }

  it('GET /turnos responde 200 con turnos.ver', async () => {
    const service = buildService();
    const res = await request(appConPermisos(['turnos.ver'], service))
      .get(`/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(200);
    // El permiso resuelto por `createRequirePermiso` llega al service: sin
    // `turnos.ver_todos` ahi es donde se acota el listado a filas propias.
    expect(service.listar).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      ['turnos.ver'],
    );
  });

  it('GET /turnos responde 403 sin turnos.ver (rol pasa, permiso falta)', async () => {
    const service = buildService();
    const res = await request(appConPermisos([], service))
      .get(`/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('POST /estados a en_espera exige turnos.recepcionar', async () => {
    const ok = await request(appConPermisos(['turnos.recepcionar']))
      .post(`/turnos/${UUID}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });
    expect(ok.status).toBe(201);

    const sinPermiso = await request(appConPermisos(['turnos.atender']))
      .post(`/turnos/${UUID}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });
    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /estados a cancelado exige turnos.cancelar', async () => {
    const res = await request(appConPermisos(['turnos.atender']))
      .post(`/turnos/${UUID}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'cancelado' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });
});
