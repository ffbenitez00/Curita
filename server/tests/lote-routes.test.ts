import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { LoteService } from '../src/modules/lote/lote.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const LOTE = '33333333-3333-4333-8333-333333333333';
const RECETA = '55555555-5555-4555-8555-555555555555';
const FARMACO = '44444444-4444-4444-8444-444444444444';

function buildService(overrides: Partial<LoteService> = {}): LoteService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarStock: vi.fn().mockResolvedValue({ lotes: [], totalDisponible: 0 }),
    listarRecetas: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtenerAlertasReceta: vi
      .fn()
      .mockResolvedValue({ condiciones: [], recetas: [] }),
    listarMisRecetas: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarMisEmisiones: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: LOTE }),
    actualizar: vi.fn().mockResolvedValue({ id: LOTE }),
    registrarEstadoLote: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'vencido',
      idUsuario: '88888888-8888-4888-8888-888888888888',
      fecha: '2026-03-01T00:00:00.000Z',
    }),
    obtenerEstadoLoteActual: vi.fn().mockResolvedValue({
      numero: 1,
      estado: 'disponible',
      idUsuario: null,
      fecha: '2026-01-01T00:00:00.000Z',
    }),
    crearReceta: vi.fn().mockResolvedValue({ id: RECETA }),
    crearRecetas: vi.fn().mockResolvedValue({ ids: [RECETA] }),
    actualizarReceta: vi.fn().mockResolvedValue({ id: RECETA }),
    darDeBajaReceta: vi.fn().mockResolvedValue(undefined),
    obtenerRecetaDetalle: vi.fn().mockResolvedValue(undefined),
    registrarEstadoReceta: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'consumida',
      idUsuario: '88888888-8888-4888-8888-888888888888',
      fecha: '2026-03-01T00:00:00.000Z',
    }),

    dispensarReceta: vi.fn().mockResolvedValue({
      id: '99999999-9999-4999-8999-999999999999',
      cantidadDisponible: 60,
      unidadesPendientes: 20,
      consumida: false,
    }),
    ...overrides,
  };
}

type Middleware = express.RequestHandler;

const pass: Middleware = (_req, _res, next) => next();

const forbidden: Middleware = (_req, _res, next) =>
  next(
    new AppError(
      403,
      'FORBIDDEN',
      'No tenés autorización para realizar esta operación.',
    ),
  );

const unauthorized: Middleware = (_req, _res, next) =>
  next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

/**
 * El middleware real escribe el actor; este hace lo mismo. Va en
 * `requireHospital` porque es el primero de la cadena y los siguientes ya lo
 * encuentran en `res.locals`.
 */
function enHospital(idHospital: string | null = HOSPITAL): Middleware {
  return (_req, res, next) => {
    res.locals.actor = {
      usuarioId: '88888888-8888-4888-8888-888888888888',
      idPersona: null,
      roles: ['HOSPITAL_ADMIN'],
      idHospitalActivo: idHospital,
    };
    next();
  };
}

/**
 * `requireOperacionFarmacia`, `requireMedico` y `requireAdmin` se pasan por
 * separado para que cada test ejercite el suyo; por defecto los tres dejan
 * pasar, porque el actor ya quedo puesto por `requireHospital`.
 */
function app(
  service = buildService(),
  opciones: {
    requireHospital?: Middleware;
    requireAdmin?: Middleware;
    requireMedico?: Middleware;
    requireOperacionFarmacia?: Middleware;
    /** Alcance de `GET /recetas/:id` (sin `hospitalId` en URL). */
    requireReceta?: Middleware;
    authenticate?: Middleware;
    requirePermiso?: RequirePermiso;
  } = {},
) {
  return createApp({
    loteService: service,
    loteRequireHospital: opciones.requireHospital ?? enHospital(),
    loteRequireRecetasTodas: opciones.requireHospital ?? enHospital(),
    loteRequireAdmin: opciones.requireAdmin ?? pass,
    loteRequireMedico: opciones.requireMedico ?? pass,
    loteRequireOperacionFarmacia: opciones.requireOperacionFarmacia ?? pass,
    loteRequireReceta: opciones.requireReceta ?? enHospital(),
    authenticate: opciones.authenticate ?? pass,
    requirePermiso: opciones.requirePermiso ?? (() => pass),
  });
}

const CUERPO_LOTE = {
  hospitalId: HOSPITAL,
  codigoLote: 'LOTE-001',
  idFarmaco: FARMACO,
  fechaFabricacion: '2026-01-01',
  fechaVencimiento: '2027-01-01',
  cantidad: 100,
};

describe('GET /lotes', () => {
  it('responde 200 con filas y total', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/lotes?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({
        hospitalId: HOSPITAL,
        pagina: 1,
        porPagina: 20,
      }),
    );
  });

  it('400 sin hospitalId', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/lotes');

    expect(res.status).toBe(400);
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('401 sin token', async () => {
    const res = await request(
      app(buildService(), { authenticate: unauthorized }),
    ).get(`/lotes?hospitalId=${HOSPITAL}`);

    expect(res.status).toBe(401);
  });

  it('valida el query antes que el alcance de hospital', async () => {
    // Un query mal formado devuelve 400 y no 403.
    const res = await request(
      app(buildService(), { requireHospital: forbidden }),
    ).get(`/lotes?hospitalId=${HOSPITAL}&pagina=0`);

    expect(res.status).toBe(400);
  });

  it('403 si el actor no tiene ese hospital', async () => {
    const service = buildService();
    const res = await request(app(service, { requireHospital: forbidden })).get(
      `/lotes?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(403);
    expect(service.listar).not.toHaveBeenCalled();
  });
});

describe('GET /lotes/stock', () => {
  it('responde 200 con los lotes disponibles y el total', async () => {
    const service = buildService({
      listarStock: vi.fn().mockResolvedValue({
        lotes: [
          {
            id: LOTE,
            fechaVencimiento: '2027-01-01T00:00:00.000Z',
            cantidadDisponible: 40,
          },
        ],
        totalDisponible: 40,
      }),
    });
    const res = await request(app(service)).get(
      `/lotes/stock?hospitalId=${HOSPITAL}&idFarmaco=${FARMACO}`,
    );

    expect(res.status).toBe(200);
    expect(res.body.totalDisponible).toBe(40);
    expect(service.listarStock).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({ hospitalId: HOSPITAL, idFarmaco: FARMACO }),
    );
  });

  it('400 sin idFarmaco', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/lotes/stock?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(400);
    expect(service.listarStock).not.toHaveBeenCalled();
  });

  it('400 sin hospitalId', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/lotes/stock?idFarmaco=${FARMACO}`,
    );

    expect(res.status).toBe(400);
    expect(service.listarStock).not.toHaveBeenCalled();
  });

  it('403 si el actor no tiene ese hospital', async () => {
    const service = buildService();
    const res = await request(app(service, { requireHospital: forbidden })).get(
      `/lotes/stock?hospitalId=${HOSPITAL}&idFarmaco=${FARMACO}`,
    );

    expect(res.status).toBe(403);
    expect(service.listarStock).not.toHaveBeenCalled();
  });
});

describe('GET /recetas', () => {
  it('responde 200 con filas y total', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/recetas?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(service.listarRecetas).toHaveBeenCalled();
  });

  it('acepta el filtro por paciente', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/recetas?hospitalId=${HOSPITAL}&idPaciente=${RECETA}`,
    );

    expect(res.status).toBe(200);
    expect(service.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({ idPaciente: RECETA }),
      // `requirePermiso` de la base no escribe permisos: el controller pasa [].
      [],
    );
  });

  it('200 sin hospitalId cuando el alcance lo permite (cross-hospital)', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/recetas?idPaciente=' + RECETA,
    );

    expect(res.status).toBe(200);
    expect(service.listarRecetas).toHaveBeenCalled();
  });
});

describe('GET /recetas/mias', () => {
  it('responde 200 con las recetas del actor, sin hospitalId', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/recetas/mias?estado=disponible&pagina=2',
    );

    expect(res.status).toBe(200);
    expect(service.listarMisRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: null }),
      expect.objectContaining({
        estado: 'disponible',
        pagina: 2,
        porPagina: 20,
      }),
    );
  });

  it('400 si el estado no pertenece al enum', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/recetas/mias?estado=otro');

    expect(res.status).toBe(400);
    expect(service.listarMisRecetas).not.toHaveBeenCalled();
  });
});

describe('GET /recetas/emitidas', () => {
  it('responde 200 y pasa el query al service', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/recetas/emitidas?estado=disponible&q=Paracetamol&pagina=2',
    );

    expect(res.status).toBe(200);
    expect(service.listarMisEmisiones).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: null }),
      expect.objectContaining({
        estado: 'disponible',
        q: 'Paracetamol',
        pagina: 2,
        porPagina: 20,
      }),
      [],
    );
  });

  it('acepta idPersona para consultar las emisiones de otro médico', async () => {
    const idPersona = '22222222-2222-4222-8222-222222222222';
    const service = buildService();
    const res = await request(app(service)).get(
      `/recetas/emitidas?idPersona=${idPersona}`,
    );

    expect(res.status).toBe(200);
    expect(service.listarMisEmisiones).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ idPersona }),
      [],
    );
  });

  it('400 si idPersona no es un UUID', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/recetas/emitidas?idPersona=no-es-uuid',
    );

    expect(res.status).toBe(400);
    expect(service.listarMisEmisiones).not.toHaveBeenCalled();
  });

  it('400 si el estado no pertenece al enum', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/recetas/emitidas?estado=otro',
    );

    expect(res.status).toBe(400);
    expect(service.listarMisEmisiones).not.toHaveBeenCalled();
  });
});

describe('GET /recetas/alertas', () => {
  const PACIENTE = '66666666-6666-4666-8666-666666666666';

  it('responde 200 con las alertas del paciente y fármaco', async () => {
    const alertas = {
      condiciones: [{ id: 'cond1', nombre: 'Insuficiencia renal' }],
      recetas: [],
    };
    const service = buildService({
      obtenerAlertasReceta: vi.fn().mockResolvedValue(alertas),
    });
    const res = await request(app(service)).get(
      `/recetas/alertas?hospitalId=${HOSPITAL}&idPaciente=${PACIENTE}&idFarmaco=${FARMACO}`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual(alertas);
    expect(service.obtenerAlertasReceta).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      { hospitalId: HOSPITAL, idPaciente: PACIENTE, idFarmaco: FARMACO },
    );
  });

  it('400 sin idPaciente', async () => {
    const res = await request(app()).get(
      `/recetas/alertas?hospitalId=${HOSPITAL}&idFarmaco=${FARMACO}`,
    );

    expect(res.status).toBe(400);
  });

  it('exige el rol de médico', async () => {
    const res = await request(
      app(buildService(), { requireMedico: forbidden }),
    ).get(
      `/recetas/alertas?hospitalId=${HOSPITAL}&idPaciente=${PACIENTE}&idFarmaco=${FARMACO}`,
    );

    expect(res.status).toBe(403);
  });

  it('exige recetas.emitir', async () => {
    const service = buildService();
    const res = await request(
      app(service, {
        requirePermiso: requirePermisoCon(['recetas.ver']),
      }),
    )
      .get(
        `/recetas/alertas?hospitalId=${HOSPITAL}&idPaciente=${PACIENTE}&idFarmaco=${FARMACO}`,
      )
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.obtenerAlertasReceta).not.toHaveBeenCalled();
  });
});

describe('POST /lotes', () => {
  it('responde 201 con el id', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/lotes').send(CUERPO_LOTE);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: LOTE });
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({ idFarmaco: FARMACO, cantidad: 100 }),
    );
  });

  it('acepta un lote sin fecha de fabricación', async () => {
    const service = buildService();
    const sinFabricacion = {
      hospitalId: HOSPITAL,
      codigoLote: 'LOTE-SIN-FAB',
      idFarmaco: FARMACO,
      fechaVencimiento: '2027-01-01',
      cantidad: 100,
    };

    const res = await request(app(service)).post('/lotes').send(sinFabricacion);

    expect(res.status).toBe(201);
    expect(service.crear).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ codigoLote: 'LOTE-SIN-FAB' }),
    );
    expect(vi.mocked(service.crear).mock.calls[0]?.[1]).not.toHaveProperty(
      'fechaFabricacion',
    );
  });

  it('400 por cantidad = 0', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/lotes')
      .send({ ...CUERPO_LOTE, cantidad: 0 });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('400 por cantidad negativa', async () => {
    const res = await request(app())
      .post('/lotes')
      .send({ ...CUERPO_LOTE, cantidad: -5 });

    expect(res.status).toBe(400);
  });

  it('400 sin idFarmaco', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/lotes')
      .send({ hospitalId: HOSPITAL, cantidad: 10 });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('400 sin hospitalId', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/lotes')
      .send({ idFarmaco: FARMACO, cantidad: 10 });

    expect(res.status).toBe(400);
  });

  it('401 sin token', async () => {
    const res = await request(
      app(buildService(), { authenticate: unauthorized }),
    )
      .post('/lotes')
      .send(CUERPO_LOTE);

    expect(res.status).toBe(401);
  });

  it('403 sin HOSPITAL_ADMIN al crear lote', async () => {
    // El alta de stock es administracion de la farmacia del hospital: un
    // MEDICO o un ENFERMERO reciben 403 aunque puedan dispensar.
    const service = buildService();
    const res = await request(app(service, { requireAdmin: forbidden }))
      .post('/lotes')
      .send(CUERPO_LOTE);

    expect(res.status).toBe(403);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('valida el body antes que el rol', async () => {
    const res = await request(app(buildService(), { requireAdmin: forbidden }))
      .post('/lotes')
      .send({});

    expect(res.status).toBe(400);
  });

  it('rechaza fechas con formato inválido', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/lotes')
      .send({
        ...CUERPO_LOTE,
        fechaFabricacion: '2026-01-01T00:00:00.000Z',
      });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });
});

describe('POST /lotes/:id/estados', () => {
  it('responde 201 con el estado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/lotes/${LOTE}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'vencido' });

    expect(res.status).toBe(201);
    expect(service.registrarEstadoLote).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({ idLote: LOTE, estado: 'vencido' }),
    );
  });

  it('400 con un estado que no existe', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/lotes/${LOTE}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'inventado' });

    expect(res.status).toBe(400);
    expect(service.registrarEstadoLote).not.toHaveBeenCalled();
  });

  it('400 con id que no es uuid', async () => {
    const res = await request(app())
      .post('/lotes/no-es-uuid/estados')
      .send({ hospitalId: HOSPITAL, estado: 'vencido' });

    expect(res.status).toBe(400);
  });

  it('403 sin rol de operación de farmacia', async () => {
    const service = buildService();
    const res = await request(
      app(service, { requireOperacionFarmacia: forbidden }),
    )
      .post(`/lotes/${LOTE}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'vencido' });

    expect(res.status).toBe(403);
  });

  it('409 en una transicion invalida', async () => {
    const service = buildService({
      registrarEstadoLote: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            409,
            'TRANSICION_INVALIDA',
            'No se puede pasar de "vencido" a "vencido".',
          ),
        ),
    });
    const res = await request(app(service))
      .post(`/lotes/${LOTE}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'vencido' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TRANSICION_INVALIDA');
  });
});

describe('GET /lotes/:id/estado', () => {
  it('responde 200 con el estado vigente', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/lotes/${LOTE}/estado?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('disponible');
    expect(service.obtenerEstadoLoteActual).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      LOTE,
    );
  });

  it('400 sin hospitalId en el query', async () => {
    // El hospital viaja en el query para que el middleware pueda acotar el
    // alcance sin adivinar.
    const service = buildService();
    const res = await request(app(service)).get(`/lotes/${LOTE}/estado`);

    expect(res.status).toBe(400);
    expect(service.obtenerEstadoLoteActual).not.toHaveBeenCalled();
  });

  it('404 si el lote no existe', async () => {
    const service = buildService({
      obtenerEstadoLoteActual: vi
        .fn()
        .mockRejectedValue(
          new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.'),
        ),
    });
    const res = await request(app(service)).get(
      `/lotes/${LOTE}/estado?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(404);
  });
});

describe('POST /recetas', () => {
  const CUERPO = {
    hospitalId: HOSPITAL,
    idPaciente: '66666666-6666-4666-8666-666666666666',
    idPersona: '77777777-7777-4777-8777-777777777777',
    idFarmaco: FARMACO,
  };

  it('responde 201 con el id', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/recetas').send(CUERPO);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: RECETA });
  });

  it('400 sin idPersona', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/recetas').send({
      hospitalId: CUERPO.hospitalId,
      idPaciente: CUERPO.idPaciente,
      idFarmaco: CUERPO.idFarmaco,
    });

    expect(res.status).toBe(400);
    expect(service.crearReceta).not.toHaveBeenCalled();
  });

  it('400 por fechaVencimiento con formato invalido', async () => {
    const res = await request(app())
      .post('/recetas')
      .send({ ...CUERPO, fechaVencimiento: '2026-3-15' });

    expect(res.status).toBe(400);
  });

  it('403 sin rol de medico', async () => {
    // `receta.id_persona` referencia `medico.id_persona`: solo un medico
    // prescribe, aunque pueda dispensar.
    const service = buildService();
    const res = await request(app(service, { requireMedico: forbidden }))
      .post('/recetas')
      .send(CUERPO);

    expect(res.status).toBe(403);
    expect(service.crearReceta).not.toHaveBeenCalled();
  });

  it('401 sin token', async () => {
    const res = await request(
      app(buildService(), { authenticate: unauthorized }),
    )
      .post('/recetas')
      .send(CUERPO);

    expect(res.status).toBe(401);
  });
});

describe('POST /recetas/:id/estados', () => {
  it('responde 201 con el estado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/recetas/${RECETA}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'vencida' });

    expect(res.status).toBe(201);
    expect(service.registrarEstadoReceta).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({ idReceta: RECETA, estado: 'vencida' }),
    );
  });

  it('400 con un estado que no existe', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/recetas/${RECETA}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'consumido' });

    expect(res.status).toBe(400);
    expect(service.registrarEstadoReceta).not.toHaveBeenCalled();
  });

  it('403 sin rol de operación de farmacia', async () => {
    const service = buildService();
    const res = await request(
      app(service, { requireOperacionFarmacia: forbidden }),
    )
      .post(`/recetas/${RECETA}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'vencida' });

    expect(res.status).toBe(403);
  });
});

describe('POST /recetas/:id/dispensaciones', () => {
  const CUERPO_DISPENSACION = {
    hospitalId: HOSPITAL,
    idLote: LOTE,
    cantidad: 10,
  };

  it('responde 201 con la dispensación', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/recetas/${RECETA}/dispensaciones`)
      .send(CUERPO_DISPENSACION);

    expect(res.status).toBe(201);
    expect(service.dispensarReceta).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['HOSPITAL_ADMIN'] }),
      expect.objectContaining({ idReceta: RECETA, idLote: LOTE, cantidad: 10 }),
    );
  });

  it('400 sin idLote', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/recetas/${RECETA}/dispensaciones`)
      .send({ hospitalId: HOSPITAL, cantidad: 10 });

    expect(res.status).toBe(400);
    expect(service.dispensarReceta).not.toHaveBeenCalled();
  });

  it('400 por cantidad = 0', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/recetas/${RECETA}/dispensaciones`)
      .send({ ...CUERPO_DISPENSACION, cantidad: 0 });

    expect(res.status).toBe(400);
    expect(service.dispensarReceta).not.toHaveBeenCalled();
  });

  it('409 por cantidad que excede la receta', async () => {
    const service = buildService({
      dispensarReceta: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            409,
            'CANTIDAD_EXCEDE_RECETA',
            'La receta solo tiene 5 unidades pendientes.',
          ),
        ),
    });
    const res = await request(app(service))
      .post(`/recetas/${RECETA}/dispensaciones`)
      .send(CUERPO_DISPENSACION);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANTIDAD_EXCEDE_RECETA');
  });

  it('403 sin rol de operación de farmacia', async () => {
    const service = buildService();
    const res = await request(
      app(service, { requireOperacionFarmacia: forbidden }),
    )
      .post(`/recetas/${RECETA}/dispensaciones`)
      .send(CUERPO_DISPENSACION);

    expect(res.status).toBe(403);
    expect(service.dispensarReceta).not.toHaveBeenCalled();
  });

  it('401 sin token', async () => {
    const res = await request(
      app(buildService(), { authenticate: unauthorized }),
    )
      .post(`/recetas/${RECETA}/dispensaciones`)
      .send(CUERPO_DISPENSACION);

    expect(res.status).toBe(401);
  });
});

describe('GET /recetas/:id', () => {
  const DETALLE = {
    id: RECETA,
    idHospital: HOSPITAL,
    idPaciente: '66666666-6666-4666-8666-666666666666',
    unidades: null,
    dosis: '1 comprimido cada 8 horas',
    descripcion: null,
    fechaVencimiento: null,
    fechaAlta: '2026-03-10T15:00:00.000Z',
    estado: 'disponible',
    paciente: {
      nombre: 'María',
      apellido: 'González',
      numeroDocumento: 30123456,
      obraSocial: 'OSDE',
    },
    medico: {
      nombre: 'Juan',
      apellido: 'Pérez',
      numeroMatricula: 'MP 12345',
    },
    farmaco: {
      nombreComercial: 'Amoxicilina',
      descripcion: null,
      presentacion: 'Comprimidos',
      cantidad: 500,
      unidad: 'mg',
      laboratorio: 'Laboratorio X',
    },
    hospital: {
      id: HOSPITAL,
      nombre: 'Hospital Central',
      cuit: '30641237899',
      telefono: null,
      direccion: null,
      ciudad: null,
      provincia: null,
    },
  };

  it('responde el detalle del service', async () => {
    const service = buildService({
      obtenerRecetaDetalle: vi.fn().mockResolvedValue(DETALLE),
    });
    const res = await request(app(service)).get(`/recetas/${RECETA}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(DETALLE);
    expect(service.obtenerRecetaDetalle).toHaveBeenCalledWith(
      expect.objectContaining({ idHospitalActivo: HOSPITAL }),
      RECETA,
      expect.any(Array),
    );
  });

  it('404 cuando el servicio reporta que la receta no existe', async () => {
    const service = buildService({
      obtenerRecetaDetalle: vi
        .fn()
        .mockRejectedValue(
          new AppError(404, 'RECETA_NO_ENCONTRADA', 'La receta no existe.'),
        ),
    });
    const res = await request(app(service)).get(`/recetas/${RECETA}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RECETA_NO_ENCONTRADA');
  });

  it('400 con un id que no es uuid', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/recetas/no-es-uuid');

    expect(res.status).toBe(400);
    expect(service.obtenerRecetaDetalle).not.toHaveBeenCalled();
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), { authenticate: unauthorized }),
    ).get(`/recetas/${RECETA}`);

    expect(res.status).toBe(401);
  });

  it('403 sin el permiso recetas.ver', async () => {
    const service = buildService();
    const res = await request(
      app(service, { requirePermiso: requirePermisoCon([]) }),
    ).get(`/recetas/${RECETA}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.obtenerRecetaDetalle).not.toHaveBeenCalled();
  });

  it('403 fuera de alcance cuando el servicio lo reporta', async () => {
    const service = buildService({
      obtenerRecetaDetalle: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            403,
            'RECETA_NO_PERMITIDA',
            'No podés ver la receta de otro paciente.',
          ),
        ),
    });
    const res = await request(app(service)).get(`/recetas/${RECETA}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('RECETA_NO_PERMITIDA');
  });
});

describe('permisos de lotes (createRequirePermiso)', () => {
  /**
   * El middleware real con repos fakes: quitar un permiso de la lista simula
   * el rol del actor sin esa fila en `permiso_rol`. Los gates de rol pasan
   * siempre, asi que un 403 viene del permiso.
   */
  function conPermisos(permisos: string[], service = buildService()) {
    return app(service, { requirePermiso: requirePermisoCon(permisos) });
  }

  it('GET /lotes responde 200 con lotes.ver', async () => {
    const service = buildService();
    const res = await request(conPermisos(['lotes.ver'], service))
      .get(`/lotes?hospitalId=${HOSPITAL}`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(200);
    expect(service.listar).toHaveBeenCalled();
  });

  it('GET /lotes responde 403 sin lotes.ver (rol pasa, permiso falta)', async () => {
    const service = buildService();
    const res = await request(conPermisos([], service))
      .get(`/lotes?hospitalId=${HOSPITAL}`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('POST /lotes exige lotes.recibir', async () => {
    const ok = await request(conPermisos(['lotes.recibir']))
      .post('/lotes')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send(CUERPO_LOTE);
    expect(ok.status).toBe(201);

    const sinPermiso = await request(conPermisos(['lotes.ver']))
      .post('/lotes')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send(CUERPO_LOTE);
    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /estados a vencido exige lotes.dar_de_baja', async () => {
    const res = await request(conPermisos([]))
      .post(`/lotes/${LOTE}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'vencido' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });
});

describe('GET /recetas con soloVigentes', () => {
  it('acepta soloVigentes=true y lo pasa al service', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/recetas?hospitalId=${HOSPITAL}&soloVigentes=true`,
    );

    expect(res.status).toBe(200);
    expect(service.listarRecetas).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ soloVigentes: true }),
      expect.any(Array),
    );
  });
});

describe('POST /recetas/lote', () => {
  const CUERPO = {
    hospitalId: HOSPITAL,
    idPaciente: '66666666-6666-4666-8666-666666666666',
    recetas: [
      {
        idFarmaco: FARMACO,
        unidades: 10,
        dosis: '1 cada 8 h',
      },
    ],
  };

  it('responde 201 con los ids creados', async () => {
    const service = buildService({
      crearRecetas: vi.fn().mockResolvedValue({ ids: [RECETA] }),
    });
    const res = await request(app(service)).post('/recetas/lote').send(CUERPO);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ids: [RECETA] });
    expect(service.crearRecetas).toHaveBeenCalled();
  });

  it('403 sin rol de m�dico', async () => {
    const service = buildService();
    const res = await request(app(service, { requireMedico: forbidden }))
      .post('/recetas/lote')
      .send(CUERPO);

    expect(res.status).toBe(403);
    expect(service.crearRecetas).not.toHaveBeenCalled();
  });
});

describe('PATCH /recetas/:id', () => {
  const CUERPO = {
    hospitalId: HOSPITAL,
    idFarmaco: FARMACO,
    dosis: 'Nueva dosis',
  };

  it('responde 200 con el id actualizado', async () => {
    const service = buildService({
      actualizarReceta: vi.fn().mockResolvedValue({ id: RECETA }),
    });
    const res = await request(app(service))
      .patch(`/recetas/${RECETA}`)
      .send(CUERPO);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: RECETA });
  });

  it('403 sin rol de m�dico', async () => {
    const service = buildService();
    const res = await request(app(service, { requireMedico: forbidden }))
      .patch(`/recetas/${RECETA}`)
      .send(CUERPO);

    expect(res.status).toBe(403);
    expect(service.actualizarReceta).not.toHaveBeenCalled();
  });
});

describe('DELETE /recetas/:id', () => {
  it('responde 204 al dar de baja', async () => {
    const service = buildService({
      darDeBajaReceta: vi.fn().mockResolvedValue(undefined),
    });
    const res = await request(app(service)).delete(
      `/recetas/${RECETA}?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(204);
    expect(service.darDeBajaReceta).toHaveBeenCalled();
  });

  it('403 sin rol de m�dico', async () => {
    const service = buildService();
    const res = await request(
      app(service, { requireMedico: forbidden }),
    ).delete(`/recetas/${RECETA}?hospitalId=${HOSPITAL}`);

    expect(res.status).toBe(403);
    expect(service.darDeBajaReceta).not.toHaveBeenCalled();
  });
});
