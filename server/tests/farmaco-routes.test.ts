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
    actualizar: vi.fn().mockResolvedValue({ id: FARMACO }),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    crearPrincipioActivo: vi.fn().mockResolvedValue({ id: 'pa1' }),
    actualizarPrincipioActivo: vi.fn().mockResolvedValue(undefined),
    darDeBajaPrincipioActivo: vi.fn().mockResolvedValue(undefined),
    crearExcipiente: vi.fn().mockResolvedValue({ id: 'ex1' }),
    actualizarExcipiente: vi.fn().mockResolvedValue(undefined),
    darDeBajaExcipiente: vi.fn().mockResolvedValue(undefined),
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
  requireAdminGlobal: express.RequestHandler = pass,
) {
  return createApp({
    farmacoService: service,
    farmacoRequireAdmin: requireAdmin,
    farmacoRequireAdminGlobal: requireAdminGlobal,
    authenticate,
    requirePermiso,
    condicionService: condicion,
  });
}

const CUERPO = {
  nombreComercial: 'Paracetamol 500 mg',
  gtin: '77900000000001',
  cantidad: 500,
};

describe('GET /farmacos', () => {
  it('responde 200 con filas y total', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/farmacos?search=para');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.buscar).toHaveBeenCalledWith({
      search: 'para',
      pagina: 1,
      porPagina: 20,
    });
  });

  it('sin search lista todo el catalogo activo', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/farmacos');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.buscar).toHaveBeenCalledWith({
      search: '',
      pagina: 1,
      porPagina: 20,
    });
  });

  it('con search vacio lista todo el catalogo activo', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/farmacos?search=');

    expect(res.status).toBe(200);
    expect(service.buscar).toHaveBeenCalledWith({
      search: '',
      pagina: 1,
      porPagina: 20,
    });
  });

  it('pasa la pagina y el tamaño de pagina al service', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/farmacos?search=&pagina=2&porPagina=10',
    );

    expect(res.status).toBe(200);
    expect(service.buscar).toHaveBeenCalledWith({
      search: '',
      pagina: 2,
      porPagina: 10,
    });
  });

  it('responde 400 con porPagina fuera de rango', async () => {
    const res = await request(app()).get('/farmacos?search=a&porPagina=999');

    expect(res.status).toBe(400);
  });

  it('responde 400 con pagina invalida', async () => {
    const res = await request(app()).get('/farmacos?search=a&pagina=0');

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

  it('responde 400 con un GTIN que no tiene 14 dígitos', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/farmacos')
      .send({ ...CUERPO, gtin: '7790000000001' });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('acepta un farmaco sin composicion ni contraindicaciones', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/farmacos').send({
      nombreComercial: 'Ibuprofeno',
      gtin: '77900000000002',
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

describe('PATCH /farmacos/:id', () => {
  it('responde 200 con el id actualizado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/farmacos/${FARMACO}`)
      .send(CUERPO);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: FARMACO });
    expect(service.actualizar).toHaveBeenCalledWith(
      FARMACO,
      expect.objectContaining({ nombreComercial: 'Paracetamol 500 mg' }),
    );
  });

  it('responde 400 con id que no es uuid', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch('/farmacos/no-es-uuid')
      .send(CUERPO);

    expect(res.status).toBe(400);
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('responde 400 con body invalido antes que el rol global', async () => {
    const res = await request(
      app(buildService(), pass, pass, undefined, undefined, forbidden),
    )
      .patch(`/farmacos/${FARMACO}`)
      .send({});

    expect(res.status).toBe(400);
  });

  it('responde 403 sin ser SUPER_ADMIN global', async () => {
    const service = buildService();
    const res = await request(
      app(service, pass, pass, undefined, undefined, forbidden),
    )
      .patch(`/farmacos/${FARMACO}`)
      .send(CUERPO);

    expect(res.status).toBe(403);
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('responde 404 si el farmaco no existe', async () => {
    const service = buildService({
      actualizar: vi
        .fn()
        .mockRejectedValue(
          new AppError(404, 'FARMACO_NO_ENCONTRADO', 'El fármaco no existe.'),
        ),
    });
    const res = await request(app(service))
      .patch(`/farmacos/${FARMACO}`)
      .send(CUERPO);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('FARMACO_NO_ENCONTRADO');
  });
});

describe('DELETE /farmacos/:id', () => {
  it('responde 204 y da de baja', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(`/farmacos/${FARMACO}`);

    expect(res.status).toBe(204);
    expect(service.darDeBaja).toHaveBeenCalledWith(FARMACO);
  });

  it('responde 403 sin ser SUPER_ADMIN global', async () => {
    const service = buildService();
    const res = await request(
      app(service, pass, pass, undefined, undefined, forbidden),
    ).delete(`/farmacos/${FARMACO}`);

    expect(res.status).toBe(403);
    expect(service.darDeBaja).not.toHaveBeenCalled();
  });
});

describe('catalogo de principios activos y excipientes (alta/edicion/baja)', () => {
  it('POST /principios-activos responde 201 con el id', async () => {
    const service = buildService({
      crearPrincipioActivo: vi.fn().mockResolvedValue({ id: 'pa1' }),
    });
    const res = await request(app(service))
      .post('/principios-activos')
      .send({ nombre: 'Paracetamol' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'pa1' });
    expect(service.crearPrincipioActivo).toHaveBeenCalledWith({
      nombre: 'Paracetamol',
    });
  });

  it('POST /principios-activos responde 403 sin rol de administracion', async () => {
    const service = buildService();
    const res = await request(app(service, forbidden))
      .post('/principios-activos')
      .send({ nombre: 'Paracetamol' });

    expect(res.status).toBe(403);
    expect(service.crearPrincipioActivo).not.toHaveBeenCalled();
  });

  it('PATCH /principios-activos/:id responde 204', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch('/principios-activos/44444444-4444-4444-8444-444444444444')
      .send({ nombre: 'Paracetamol nuevo' });

    expect(res.status).toBe(204);
    expect(service.actualizarPrincipioActivo).toHaveBeenCalledWith(
      '44444444-4444-4444-8444-444444444444',
      { nombre: 'Paracetamol nuevo' },
    );
  });

  it('PATCH /principios-activos/:id responde 403 sin ser SUPER_ADMIN global', async () => {
    const service = buildService();
    const res = await request(
      app(service, pass, pass, undefined, undefined, forbidden),
    )
      .patch('/principios-activos/44444444-4444-4444-8444-444444444444')
      .send({ nombre: 'Paracetamol nuevo' });

    expect(res.status).toBe(403);
    expect(service.actualizarPrincipioActivo).not.toHaveBeenCalled();
  });

  it('DELETE /principios-activos/:id responde 204', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(
      '/principios-activos/44444444-4444-4444-8444-444444444444',
    );

    expect(res.status).toBe(204);
    expect(service.darDeBajaPrincipioActivo).toHaveBeenCalledWith(
      '44444444-4444-4444-8444-444444444444',
    );
  });

  it('DELETE /excipientes/:id responde 403 sin ser SUPER_ADMIN global', async () => {
    const service = buildService();
    const res = await request(
      app(service, pass, pass, undefined, undefined, forbidden),
    ).delete('/excipientes/55555555-5555-4555-8555-555555555555');

    expect(res.status).toBe(403);
    expect(service.darDeBajaExcipiente).not.toHaveBeenCalled();
  });
});
