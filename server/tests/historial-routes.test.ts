import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { HistorialPaciente } from '../src/modules/historial/historial.repository.js';
import type { HistorialService } from '../src/modules/historial/historial.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const ID_PERSONA = '22222222-2222-4222-8222-222222222222';
const USUARIO = '44444444-4444-4444-8444-444444444444';

const pass: express.RequestHandler = (_req, _res, next) => next();
const unauthorized: express.RequestHandler = (_req, _res, next) =>
  next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

/** Escribe el actor y el hospital activo como lo haria el middleware real. */
const conActor: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: USUARIO };
  res.locals.actor = {
    usuarioId: USUARIO,
    idPersona: 'p9',
    roles: ['MEDICO'],
    rolesGlobal: [],
    idHospitalActivo: HOSPITAL,
  };
  next();
};

/** Vista PACIENTE sin hospital activo. */
const conPaciente: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: USUARIO };
  res.locals.actor = {
    usuarioId: USUARIO,
    idPersona: ID_PERSONA,
    roles: ['PACIENTE'],
    rolesGlobal: ['PACIENTE'],
    idHospitalActivo: null,
  };
  next();
};

const HISTORIAL: HistorialPaciente = {
  alcance: 'clinico',
  paciente: {
    idPersona: ID_PERSONA,
    nombre: 'Ana',
    apellido: 'Pérez',
    numeroDocumento: 30111222,
    fechaNacimiento: '1988-04-12',
    sexo: 'Femenino',
    telefono: null,
    email: null,
    domicilio: null,
    obraSocial: null,
    fechaAltaPaciente: new Date('2024-01-01T00:00:00.000Z'),
  },
  turnos: [],
  condiciones: [],
  estudios: [],
  recetas: [],
};

function buildService(
  overrides: Partial<HistorialService> = {},
): HistorialService {
  return {
    obtener: vi.fn().mockResolvedValue(HISTORIAL),
    obtenerPropio: vi.fn().mockResolvedValue(HISTORIAL),
    ...overrides,
  };
}

function app(
  service = buildService(),
  requirePermiso: RequirePermiso = () => pass,
  authenticate: express.RequestHandler = pass,
) {
  return createApp({
    historialService: service,
    authenticate,
    requirePermiso,
    historialRequireActor: conActor,
    historialPropioRequireActor: conPaciente,
    dashboardRequireRole: pass,
    profesionalRequireActor: pass,
    permisoRequireAdmin: pass,
    permisoRequireSuperAdmin: pass,
    estudioRequireActor: pass,
    hospitalRequireSuperAdmin: pass,
    hospitalRequireConfiguracion: pass,
    usuarioRequireHospital: pass,
    turnoRequireHospital: pass,
    turnoRequireAdmin: pass,
    turnoRequireEstado: pass,
    turnoRequireVisita: pass,
    farmacoRequireAdmin: pass,
    loteRequireHospital: pass,
    loteRequireAdmin: pass,
    loteRequireOperacionFarmacia: pass,
    loteRequireMedico: pass,
    loteRequireReceta: pass,
  });
}

const HISTORIAL_JSON = JSON.parse(JSON.stringify(HISTORIAL));

describe('GET /pacientes/:idPersona/historial', () => {
  it('200 con el historial del paciente', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/pacientes/${ID_PERSONA}/historial?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual(HISTORIAL_JSON);
    expect(service.obtener).toHaveBeenCalledWith(
      expect.objectContaining({ idHospitalActivo: HOSPITAL }),
      ID_PERSONA,
      'clinico',
    );
  });

  it('200 sin hospitalId: el middleware resuelve el hospital de la vista', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/pacientes/${ID_PERSONA}/historial`,
    );

    expect(res.status).toBe(200);
    expect(service.obtener).toHaveBeenCalledWith(
      expect.objectContaining({ idHospitalActivo: HOSPITAL }),
      ID_PERSONA,
      'clinico',
    );
  });

  it('acepta alcance=completo y lo pasa al service', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/pacientes/${ID_PERSONA}/historial?alcance=completo`,
    );

    expect(res.status).toBe(200);
    expect(service.obtener).toHaveBeenCalledWith(
      expect.anything(),
      ID_PERSONA,
      'completo',
    );
  });

  it('400 con alcance invalido', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/pacientes/${ID_PERSONA}/historial?alcance=otro`,
    );

    expect(res.status).toBe(400);
    expect(service.obtener).not.toHaveBeenCalled();
  });

  it('400 con idPersona que no es uuid', async () => {
    const res = await request(app()).get(
      `/pacientes/no-es-uuid/historial?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(400);
  });

  it('403 cuando el paciente no esta recepcionado', async () => {
    const service = buildService({
      obtener: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            403,
            'HISTORIAL_NO_HABILITADO',
            'El historial solo está disponible con el paciente recepcionado en este hospital.',
          ),
        ),
    });
    const res = await request(app(service)).get(
      `/pacientes/${ID_PERSONA}/historial?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('HISTORIAL_NO_HABILITADO');
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, unauthorized),
    ).get(`/pacientes/${ID_PERSONA}/historial?hospitalId=${HOSPITAL}`);

    expect(res.status).toBe(401);
  });

  it('403 sin el permiso historial.ver', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      `/pacientes/${ID_PERSONA}/historial?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.obtener).not.toHaveBeenCalled();
  });
});

describe('GET /historial/mio', () => {
  it('200 con el historial propio del paciente', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/historial/mio');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(HISTORIAL_JSON);
    expect(service.obtenerPropio).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: ID_PERSONA, roles: ['PACIENTE'] }),
    );
    expect(service.obtener).not.toHaveBeenCalled();
  });

  it('403 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, unauthorized),
    ).get('/historial/mio');

    expect(res.status).toBe(401);
  });

  it('403 sin el permiso historial.propio', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      '/historial/mio',
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.obtenerPropio).not.toHaveBeenCalled();
  });
});
