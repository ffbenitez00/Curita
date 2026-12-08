import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { EstudioService } from '../src/modules/estudio/estudio.service.js';

function buildService(overrides: Partial<EstudioService> = {}): EstudioService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarCondicionesActivas: vi.fn().mockResolvedValue([]),
    obtener: vi.fn().mockResolvedValue({}),
    crear: vi.fn().mockResolvedValue({ id: 'e1' }),
    actualizar: vi.fn().mockResolvedValue({}),
    eliminar: vi.fn().mockResolvedValue(undefined),
    descargarAdjunto: vi.fn().mockResolvedValue({
      ruta: 'C:\\tmp\\archivo.pdf',
      nombreOriginal: 'archivo.pdf',
      mime: 'application/pdf',
      tamano: 10,
    }),
    registrarEstado: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'en_revision',
      idUsuario: 'u1',
      observacion: null,
      fecha: '2026-03-01T00:00:00.000Z',
    }),
    obtenerEstadoActual: vi.fn().mockResolvedValue({
      numero: 1,
      estado: 'pendiente',
      idUsuario: null,
      observacion: null,
      fecha: '2026-01-01T00:00:00.000Z',
    }),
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

// El controller lee el actor de `res.locals`, asi que el middleware de pruebas
// lo escribe.
const conActor: express.RequestHandler = (_req, res, next) => {
  res.locals.actor = {
    usuarioId: 'u1',
    idPersona: 'p1',
    roles: ['MEDICO'],
    idHospitalActivo: 'h1',
  };
  next();
};

const UUID = '11111111-1111-4111-8111-111111111111';

function app(
  service = buildService(),
  requireActor: express.RequestHandler = conActor,
  authenticate: express.RequestHandler = pass,
) {
  return createApp({
    estudioService: service,
    authenticate,
    requirePermiso: () => pass,
    estudioRequireActor: requireActor,
  });
}

describe('GET /estudios', () => {
  it('responde 200 con pagina y porPagina por defecto', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/estudios');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({
        idPaciente: undefined,
        idHospital: undefined,
        limit: 20,
        offset: 0,
      }),
    );
  });

  it('calcula el offset desde la pagina', async () => {
    const service = buildService();
    await request(app(service)).get('/estudios?pagina=3&porPagina=10');

    expect(service.listar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ limit: 10, offset: 20 }),
    );
  });

  it('responde 400 con pagina no numerica', async () => {
    const res = await request(app()).get('/estudios?pagina=abc');

    expect(res.status).toBe(400);
  });

  it('propaga los filtros de estado y documento', async () => {
    const service = buildService();
    await request(app(service)).get(
      '/estudios?estado=rechazado&numeroDocumento=30123456',
    );

    expect(service.listar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        estado: 'rechazado',
        numeroDocumento: 30123456,
      }),
    );
  });

  it('responde 400 con un estado desconocido', async () => {
    const res = await request(app()).get('/estudios?estado=cancelable');

    expect(res.status).toBe(400);
  });

  it('responde 403 sin autorizacion', async () => {
    const res = await request(app(buildService(), forbidden)).get('/estudios');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('POST /estudios', () => {
  it('responde 201 con el id del estudio', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/estudios').send({
      idPaciente: UUID,
      descripcion: 'Hemograma',
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'e1' });
    // `idCondiciones` y `pagina` tienen default en el schema.
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ descripcion: 'Hemograma', idCondiciones: [] }),
      [],
    );
  });

  it('responde 400 con descripcion vacia', async () => {
    const res = await request(app()).post('/estudios').send({
      idPaciente: UUID,
      descripcion: '   ',
    });

    expect(res.status).toBe(400);
  });

  it('responde 400 con adjuntoUrl invalida', async () => {
    const res = await request(app()).post('/estudios').send({
      idPaciente: UUID,
      descripcion: 'Hemograma',
      adjuntoUrl: 'no-es-una-url',
    });

    expect(res.status).toBe(400);
  });
});

describe('POST /estudios/:id/estados', () => {
  it('responde 201 con el estado registrado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/estudios/${UUID}/estados`)
      .send({ estado: 'en_revision' });

    expect(res.status).toBe(201);
    expect(res.body.numero).toBe(2);
    expect(service.registrarEstado).toHaveBeenCalledWith({
      idEstudio: UUID,
      estado: 'en_revision',
      // El autor sale del actor, no del body.
      idUsuario: 'u1',
      observacion: undefined,
    });
  });

  it('responde 400 con estado desconocido', async () => {
    const res = await request(app())
      .post(`/estudios/${UUID}/estados`)
      .send({ estado: 'cancelable' });

    expect(res.status).toBe(400);
  });

  it('acepta rechazado como salida de la verificacion', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/estudios/${UUID}/estados`)
      .send({ estado: 'rechazado' });

    expect(res.status).toBe(201);
    expect(service.registrarEstado).toHaveBeenCalledWith({
      idEstudio: UUID,
      estado: 'rechazado',
      idUsuario: 'u1',
      observacion: undefined,
    });
  });

  it('responde 400 con id que no es uuid', async () => {
    const res = await request(app())
      .post('/estudios/no-es-uuid/estados')
      .send({ estado: 'en_revision' });

    expect(res.status).toBe(400);
  });
});

describe('GET /estudios/:id/estado', () => {
  it('responde 200 con el estado vigente', async () => {
    const res = await request(app()).get(`/estudios/${UUID}/estado`);

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('pendiente');
  });
});
