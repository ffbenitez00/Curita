import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { CondicionService } from '../src/modules/condicion/condicion.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const CONDICION = '11111111-1111-4111-8111-111111111111';
const FARMACO = '22222222-2222-4222-8222-222222222222';
const REGISTRO = '33333333-3333-4333-8333-333333333333';
const USUARIO = '44444444-4444-4444-8444-444444444444';
const CONTEXTO = { idUsuario: USUARIO, idHospital: null };

const pass: express.RequestHandler = (_req, _res, next) => next();
/** Escribe el auth igual que `authenticate` en produccion. */
const conAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: USUARIO };
  next();
};
const forbidden: express.RequestHandler = (_req, _res, next) =>
  next(
    new AppError(
      403,
      'FORBIDDEN',
      'No tenés autorización para realizar esta operación.',
    ),
  );
const unauthorized: express.RequestHandler = (_req, _res, next) =>
  next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

function buildService(
  overrides: Partial<CondicionService> = {},
): CondicionService {
  return {
    listar: vi.fn().mockResolvedValue([
      {
        id: CONDICION,
        nombre: 'Asma',
        tipo: null,
        descripcion: null,
        contraindicadoEn: [{ id: FARMACO, nombreComercial: 'Salbutamol' }],
      },
    ]),
    crear: vi.fn().mockResolvedValue({ id: CONDICION }),
    editar: vi.fn().mockResolvedValue(undefined),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    agregarContraindicadoEn: vi.fn().mockResolvedValue({ id: REGISTRO }),
    quitarContraindicadoEn: vi.fn().mockResolvedValue(undefined),
    agregarContraindicadoCon: vi.fn().mockResolvedValue({ id: REGISTRO }),
    quitarContraindicadoCon: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

/**
 * El catalogo no encadena ningun gate de rol: los `requireActor` de otros
 * modulos estan puestos en `forbidden` para probarlo. El unico gate real es
 * `requirePermiso` (middleware real via `requirePermisoCon`).
 */
function app(
  service = buildService(),
  requirePermiso: RequirePermiso = () => pass,
  authenticate: express.RequestHandler = conAuth,
) {
  return createApp({
    condicionService: service,
    authenticate,
    requirePermiso,
    estudioRequireActor: forbidden,
    farmacoRequireAdmin: forbidden,
    usuarioRequireHospital: forbidden,
    turnoRequireHospital: forbidden,
  });
}

describe('GET /condiciones', () => {
  it('responde 200 con la lista, sin pasar por ningun requireActor', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/condiciones');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        id: CONDICION,
        nombre: 'Asma',
        tipo: null,
        descripcion: null,
        contraindicadoEn: [{ id: FARMACO, nombreComercial: 'Salbutamol' }],
      },
    ]);
    expect(service.listar).toHaveBeenCalled();
  });

  it('401 sin autenticar', async () => {
    const service = buildService();
    const res = await request(app(service, () => pass, unauthorized)).get(
      '/condiciones',
    );

    expect(res.status).toBe(401);
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('403 sin condiciones.ver aunque el rol pase', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .get('/condiciones')
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('200 con condiciones.ver', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon(['condiciones.ver'])),
    )
      .get('/condiciones')
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(200);
    expect(service.listar).toHaveBeenCalled();
  });
});

describe('escritura de condiciones', () => {
  it('POST /condiciones crea con condiciones.gestionar', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon(['condiciones.gestionar'])),
    )
      .post('/condiciones')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ nombre: 'Diabetes', tipo: 'crónica' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: CONDICION });
    expect(service.crear).toHaveBeenCalledWith(
      {
        nombre: 'Diabetes',
        tipo: 'crónica',
      },
      { idUsuario: USUARIO, idHospital: 'h1' },
    );
  });

  it('POST /condiciones 403 con solo condiciones.ver', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon(['condiciones.ver'])),
    )
      .post('/condiciones')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ nombre: 'Diabetes' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('POST /condiciones 400 sin nombre', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/condiciones').send({});

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('PATCH /condiciones/:id edita y responde 204', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/condiciones/${CONDICION}`)
      .send({ nombre: 'Asma grave' });

    expect(res.status).toBe(204);
    expect(service.editar).toHaveBeenCalledWith(
      CONDICION,
      {
        nombre: 'Asma grave',
      },
      CONTEXTO,
    );
  });

  it('PATCH /condiciones/:id 400 sin campos', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/condiciones/${CONDICION}`)
      .send({});

    expect(res.status).toBe(400);
    expect(service.editar).not.toHaveBeenCalled();
  });

  it('PATCH /condiciones/:id 400 con id que no es uuid', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch('/condiciones/no-es-uuid')
      .send({ nombre: 'Asma' });

    expect(res.status).toBe(400);
    expect(service.editar).not.toHaveBeenCalled();
  });

  it('DELETE /condiciones/:id da de baja y responde 204', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(`/condiciones/${CONDICION}`);

    expect(res.status).toBe(204);
    expect(service.darDeBaja).toHaveBeenCalledWith(CONDICION, CONTEXTO);
  });

  it('propaga el 409 de nombre duplicado', async () => {
    const service = buildService({
      crear: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            409,
            'CONDICION_DUPLICADA',
            'Ya existe una condición con ese nombre.',
          ),
        ),
    });
    const res = await request(app(service))
      .post('/condiciones')
      .send({ nombre: 'Asma' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONDICION_DUPLICADA');
  });
});

describe('contraindicaciones', () => {
  it('POST /condiciones/:id/contraindicados agrega el par', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/condiciones/${CONDICION}/contraindicados`)
      .send({ idFarmaco: FARMACO });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: REGISTRO });
    expect(service.agregarContraindicadoEn).toHaveBeenCalledWith(
      CONDICION,
      {
        idFarmaco: FARMACO,
      },
      CONTEXTO,
    );
  });

  it('DELETE /condiciones/:id/contraindicados/:idContraindicado quita el par', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(
      `/condiciones/${CONDICION}/contraindicados/${REGISTRO}`,
    );

    expect(res.status).toBe(204);
    expect(service.quitarContraindicadoEn).toHaveBeenCalledWith(
      CONDICION,
      REGISTRO,
      CONTEXTO,
    );
  });

  it('POST /farmacos/:id/contraindicados agrega el par farmaco x farmaco', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/farmacos/${FARMACO}/contraindicados`)
      .send({ idRelacionado: CONDICION });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: REGISTRO });
    expect(service.agregarContraindicadoCon).toHaveBeenCalledWith(FARMACO, {
      idRelacionado: CONDICION,
    });
  });

  it('DELETE /farmacos/:id/contraindicados/:idRelacionado quita el par', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(
      `/farmacos/${FARMACO}/contraindicados/${CONDICION}`,
    );

    expect(res.status).toBe(204);
    expect(service.quitarContraindicadoCon).toHaveBeenCalledWith(
      FARMACO,
      CONDICION,
    );
  });

  it('las dos rutas de contraindicados exigen condiciones.gestionar', async () => {
    const service = buildService();
    const soloLectura = requirePermisoCon(['condiciones.ver']);

    const desdeCondicion = await request(app(service, soloLectura))
      .post(`/condiciones/${CONDICION}/contraindicados`)
      .send({ idFarmaco: FARMACO });
    const desdeFarmaco = await request(app(service, soloLectura))
      .post(`/farmacos/${FARMACO}/contraindicados`)
      .send({ idRelacionado: CONDICION });

    expect(desdeCondicion.status).toBe(403);
    expect(desdeCondicion.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(desdeFarmaco.status).toBe(403);
    expect(desdeFarmaco.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.agregarContraindicadoEn).not.toHaveBeenCalled();
    expect(service.agregarContraindicadoCon).not.toHaveBeenCalled();
  });

  it('POST /condiciones/:id/contraindicados 400 sin idFarmaco', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/condiciones/${CONDICION}/contraindicados`)
      .send({});

    expect(res.status).toBe(400);
    expect(service.agregarContraindicadoEn).not.toHaveBeenCalled();
  });
});
