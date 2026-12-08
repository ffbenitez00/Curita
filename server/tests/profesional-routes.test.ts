import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { ProfesionalService } from '../src/modules/profesional/profesional.service.js';

function buildService(
  overrides: Partial<ProfesionalService> = {},
): ProfesionalService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    disponibilidad: vi.fn().mockResolvedValue({ estado: 'disponible' }),
    crear: vi.fn().mockResolvedValue({ idPersona: 'p1' }),
    registrarMedico: vi.fn().mockResolvedValue({ idPersona: 'p1' }),
    registrarEnfermero: vi.fn().mockResolvedValue({ idPersona: 'p1' }),
    registrarFarmaceuta: vi.fn().mockResolvedValue({ idPersona: 'p1' }),
    asignarEspecialidad: vi.fn().mockResolvedValue({
      idPersona: 'p1',
      idEspecialidad: 'e1',
      estado: 'insertada',
    }),
    quitarEspecialidad: vi.fn().mockResolvedValue({
      idPersona: 'p1',
      idEspecialidad: 'e1',
      estado: 'dada_de_baja',
    }),
    listarEspecialidades: vi.fn().mockResolvedValue([]),
    crearEspecialidad: vi.fn().mockResolvedValue({ id: 'e1' }),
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

const UUID = '11111111-1111-4111-8111-111111111111';

function app(
  service = buildService(),
  requireActor: express.RequestHandler = pass,
  authenticate: express.RequestHandler = pass,
) {
  return createApp({
    profesionalService: service,
    authenticate,
    requirePermiso: () => pass,
    profesionalRequireActor: requireActor,
  });
}

describe('GET /profesionales', () => {
  it('responde 200 con pagina y porPagina por defecto', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/profesionales');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        idEspecialidad: undefined,
        soloActivos: true,
        limit: 20,
        offset: 0,
      }),
      undefined,
    );
  });

  it('calcula el offset desde la pagina', async () => {
    const service = buildService();
    await request(app(service)).get('/profesionales?pagina=3&porPagina=10');

    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 10, offset: 20 }),
      undefined,
    );
  });

  it('responde 400 si pagina no es un numero', async () => {
    const res = await request(app()).get('/profesionales?pagina=abc');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('responde 403 sin HOSPITAL_ADMIN', async () => {
    const res = await request(app(buildService(), forbidden)).get(
      '/profesionales',
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('responde 401 sin token', async () => {
    const res = await request(app(buildService(), pass, unauthorized)).get(
      '/profesionales',
    );

    expect(res.status).toBe(401);
  });
});

describe('POST /profesionales/medicos', () => {
  it('responde 201 con el idPersona registrado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/profesionales/medicos')
      .send({ idPersona: UUID, numeroMatricula: 'M-1' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ idPersona: 'p1' });
    expect(service.registrarMedico).toHaveBeenCalledWith({
      idPersona: UUID,
      numeroMatricula: 'M-1',
      idEspecialidades: [],
    });
  });

  it('responde 400 si numeroMatricula esta vacio', async () => {
    const res = await request(app())
      .post('/profesionales/medicos')
      .send({ idPersona: UUID, numeroMatricula: '' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details?.[0].field).toBe('numeroMatricula');
  });

  it('responde 400 si idPersona no es un uuid', async () => {
    const res = await request(app())
      .post('/profesionales/medicos')
      .send({ idPersona: 'no-uuid', numeroMatricula: 'M-1' });

    expect(res.status).toBe(400);
  });
});

describe('POST /profesionales/enfermeros y /farmaceutas', () => {
  it('responde 201 al registrar un enfermero', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/profesionales/enfermeros')
      .send({ idPersona: UUID, numeroMatricula: 'E-1' });

    expect(res.status).toBe(201);
    expect(service.registrarEnfermero).toHaveBeenCalledOnce();
  });

  it('responde 201 al registrar un farmaceuta', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/profesionales/farmaceutas')
      .send({ idPersona: UUID, numeroMatricula: 'F-1' });

    expect(res.status).toBe(201);
    expect(service.registrarFarmaceuta).toHaveBeenCalledOnce();
  });

  it('responde 400 si numeroMatricula excede 20 caracteres', async () => {
    const res = await request(app())
      .post('/profesionales/medicos')
      .send({ idPersona: UUID, numeroMatricula: 'x'.repeat(21) });

    expect(res.status).toBe(400);
  });
});

describe('POST /profesionales/:idPersona/especialidades', () => {
  it('responde 200 con el estado de la asignacion', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/profesionales/${UUID}/especialidades`)
      .send({ idEspecialidad: '22222222-2222-4222-8222-222222222222' });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('insertada');
    expect(service.asignarEspecialidad).toHaveBeenCalledWith(
      {
        idPersona: UUID,
        idEspecialidad: '22222222-2222-4222-8222-222222222222',
        idHospital: undefined,
      },
      undefined,
    );
  });

  it('responde 400 si el idPersona del path no es un uuid', async () => {
    const res = await request(app())
      .post('/profesionales/no-uuid/especialidades')
      .send({ idEspecialidad: UUID });

    expect(res.status).toBe(400);
    expect(res.body.error.details?.[0].field).toBe('params.idPersona');
  });
});

describe('GET /especialidades', () => {
  it('responde 200 sin exigir rol de administracion', async () => {
    const service = buildService({
      listarEspecialidades: vi
        .fn()
        .mockResolvedValue([{ id: 'e1', nombre: 'Cardiologia' }]),
    });
    const res = await request(app(service, forbidden)).get('/especialidades');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 'e1', nombre: 'Cardiologia' }]);
  });
});

describe('POST /especialidades', () => {
  it('responde 201 con el id creado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/especialidades')
      .send({ nombre: 'Cardiologia' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'e1' });
  });

  it('responde 400 si el nombre esta vacio', async () => {
    const res = await request(app())
      .post('/especialidades')
      .send({ nombre: '' });

    expect(res.status).toBe(400);
  });

  it('responde 403 sin HOSPITAL_ADMIN', async () => {
    const res = await request(app(buildService(), forbidden)).post(
      '/especialidades',
    );

    expect(res.status).toBe(403);
  });
});
