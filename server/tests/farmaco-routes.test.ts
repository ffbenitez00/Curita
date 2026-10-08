import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { FarmacoService } from '../src/modules/farmaco/farmaco.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const FARMACO = '33333333-3333-4333-8333-333333333333';

function buildService(overrides: Partial<FarmacoService> = {}): FarmacoService {
  return {
    obtener: vi.fn().mockResolvedValue({
      id: FARMACO,
      nombreComercial: 'Paracetamol 500 mg',
      descripcion: null,
      presentacion: null,
      cantidad: 500,
      unidad: 'mg',
      laboratorio: null,
      fechaAlta: '2026-01-01T00:00:00.000Z',
      principiosActivos: [],
      excipientes: [],
      contraindicadoEn: [],
      contraindicadoCon: [],
    }),
    buscar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarCondiciones: vi.fn().mockResolvedValue([]),
    listarPrincipiosActivos: vi.fn().mockResolvedValue([]),
    listarExcipientes: vi.fn().mockResolvedValue([]),
    crear: vi.fn().mockResolvedValue({ id: FARMACO }),
    ...overrides,
  };
}

const pass = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next();

function buildCondicionService() {
  return {
    listar: vi.fn().mockResolvedValue([]),
    crear: vi.fn().mockResolvedValue({ id: 'c1' }),
    editar: vi.fn().mockResolvedValue(undefined),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    agregarContraindicadoEn: vi.fn().mockResolvedValue({ id: 'x1' }),
    quitarContraindicadoEn: vi.fn().mockResolvedValue(undefined),
    agregarContraindicadoCon: vi.fn().mockResolvedValue({ id: 'x2' }),
    quitarContraindicadoCon: vi.fn().mockResolvedValue(undefined),
  };
}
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

/** Escribe el auth igual que `authenticate` en produccion. */
const conAuth = (
  _req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => {
  res.locals.auth = { usuarioId: '44444444-4444-4444-8444-444444444444' };
  next();
};

function app(
  service = buildService(),
  requireAdmin: express.RequestHandler = pass,
  authenticate: express.RequestHandler = pass,
  condicion = buildCondicionService(),
  requirePermiso: RequirePermiso = () => pass,
) {
  return createApp({
    farmacoService: service,
    farmacoRequireAdmin: requireAdmin,
    authenticate,
    requirePermiso,
    condicionService: condicion,
  });
}

const CUERPO = { nombreComercial: 'Paracetamol 500 mg', cantidad: 500 };

describe('GET /farmacos', () => {
  it('responde 200 con filas y total', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/farmacos?search=para');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.buscar).toHaveBeenCalledWith({ search: 'para', limite: 20 });
  });

  it('responde 400 sin search', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/farmacos');

    expect(res.status).toBe(400);
    expect(service.buscar).not.toHaveBeenCalled();
  });

  it('responde 400 con search vacio', async () => {
    const res = await request(app()).get('/farmacos?search=');

    expect(res.status).toBe(400);
  });

  it('responde 400 con limite fuera de rango', async () => {
    const res = await request(app()).get('/farmacos?search=a&limite=999');

    expect(res.status).toBe(400);
  });

  it('responde 401 sin token', async () => {
    const res = await request(app(buildService(), pass, unauthorized)).get(
      '/farmacos?search=a',
    );

    expect(res.status).toBe(401);
  });

  it('no exige rol de administracion para leer', async () => {
    // El catalogo es global: leer solo pide estar autenticado.
    const res = await request(app(buildService(), forbidden)).get(
      '/farmacos?search=a',
    );

    expect(res.status).toBe(200);
  });
});

describe('GET /farmacos/:id', () => {
  it('responde 200 con el detalle', async () => {
    const service = buildService();
    const res = await request(app(service)).get(`/farmacos/${FARMACO}`);

    expect(res.status).toBe(200);
    expect(res.body.nombreComercial).toBe('Paracetamol 500 mg');
    expect(service.obtener).toHaveBeenCalledWith(FARMACO);
  });

  it('responde 400 con id que no es uuid', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/farmacos/no-es-uuid');

    expect(res.status).toBe(400);
    expect(service.obtener).not.toHaveBeenCalled();
  });

  it('responde 404 si no existe', async () => {
    const service = buildService({
      obtener: vi
        .fn()
        .mockRejectedValue(
          new AppError(404, 'FARMACO_NO_ENCONTRADO', 'El fármaco no existe.'),
        ),
    });
    const res = await request(app(service)).get(`/farmacos/${FARMACO}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('FARMACO_NO_ENCONTRADO');
  });
});

describe('POST /farmacos', () => {
  it('responde 201 con el id', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/farmacos').send(CUERPO);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: FARMACO });
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({ nombreComercial: 'Paracetamol 500 mg' }),
    );
  });

  it('responde 403 sin rol de administracion', async () => {
    const service = buildService();
    const res = await request(app(service, forbidden))
      .post('/farmacos')
      .send(CUERPO);

    expect(res.status).toBe(403);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('responde 400 sin nombreComercial', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/farmacos').send({});

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('acepta un farmaco sin composicion ni contraindicaciones', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/farmacos').send({
      nombreComercial: 'Ibuprofeno',
    });

    expect(res.status).toBe(201);
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        principiosActivos: [],
        excipientes: [],
        contraindicadoEn: [],
        contraindicadoCon: [],
      }),
    );
  });

  it('valida el body antes que el rol', async () => {
    // El orden importa: un body invalido devuelve 400, no 403.
    const res = await request(app(buildService(), forbidden))
      .post('/farmacos')
      .send({});

    expect(res.status).toBe(400);
  });
});

describe('GET /condiciones', () => {
  it('lo responde el router de condicion, no el de farmaco', async () => {
    // `farmaco.routes.ts` no declara la ruta a proposito: montado dos veces,
    // la del router de `condicion` (anterior en `app.use`) gana. Este test lo
    // fija: el service de farmaco no se toca.
    const service = buildService();
    const condicion = buildCondicionService();
    const res = await request(app(service, pass, pass, condicion)).get(
      '/condiciones',
    );

    expect(res.status).toBe(200);
    expect(condicion.listar).toHaveBeenCalled();
    expect(service.listarCondiciones).not.toHaveBeenCalled();
  });
});

describe('GET /principios-activos y GET /excipientes', () => {
  it('responde 200 con el catalogo de principios activos', async () => {
    const service = buildService({
      listarPrincipiosActivos: vi
        .fn()
        .mockResolvedValue([
          { id: '44444444-4444-4444-8444-444444444444', nombre: 'Paracetamol' },
        ]),
    });
    const res = await request(app(service)).get('/principios-activos');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: '44444444-4444-4444-8444-444444444444', nombre: 'Paracetamol' },
    ]);
    expect(service.listarPrincipiosActivos).toHaveBeenCalled();
  });

  it('responde 200 con el catalogo de excipientes', async () => {
    const service = buildService({
      listarExcipientes: vi.fn().mockResolvedValue([
        {
          id: '55555555-5555-4555-8555-555555555555',
          nombre: 'Almidón de maíz',
        },
      ]),
    });
    const res = await request(app(service)).get('/excipientes');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: '55555555-5555-4555-8555-555555555555', nombre: 'Almidón de maíz' },
    ]);
    expect(service.listarExcipientes).toHaveBeenCalled();
  });

  it('401 sin autenticar en principios-activos', async () => {
    const res = await request(app(buildService(), pass, unauthorized)).get(
      '/principios-activos',
    );

    expect(res.status).toBe(401);
  });

  it('403 sin el permiso farmacos.ver', async () => {
    const service = buildService();
    const res = await request(
      app(
        service,
        pass,
        conAuth,
        buildCondicionService(),
        requirePermisoCon([]),
      ),
    ).get('/excipientes');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listarExcipientes).not.toHaveBeenCalled();
  });
});
