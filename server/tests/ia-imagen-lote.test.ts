import express from 'express';
import request, { type Test } from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import { AppError } from '../src/lib/http-error.js';
import type { AuditoriaService } from '../src/modules/auditoria/auditoria.service.js';
import type { RequireRolAsignadoIA } from '../src/modules/ia/ia.roles.middleware.js';
import { createImagenLoteService } from '../src/modules/ia/imagen-lote.service.js';
import type { ImagenLoteService } from '../src/modules/ia/imagen-lote.service.js';
import { createIaService } from '../src/modules/ia/ia.service.js';
import type { IaService } from '../src/modules/ia/ia.service.js';
import { createPoliticaLimites } from '../src/modules/ia/politicas/limites.js';
import type { ProveedorIA } from '../src/modules/ia/proveedor.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(24),
]);

const CAMPOS_VALIDOS = {
  gtin: '77900000000001',
  codigoLote: 'LOTE-25',
  cantidad: 120,
  fechaFabricacion: '2025-01-15',
  fechaVencimiento: '2027-01-15',
  nombreFarmaco: 'Ibuprofeno',
};

function proveedorFake(valor: unknown = CAMPOS_VALIDOS): ProveedorIA {
  return {
    nombre: 'fake',
    configurado: true,
    soporta: () => true,
    modeloDe: (tarea) => `modelo-${tarea}`,
    generarTexto: vi.fn(),
    generarEstructurado: vi.fn().mockResolvedValue({
      valor,
      modelo: 'modelo-imagen',
      uso: { tokensEntrada: 400, tokensSalida: 30 },
    }),
  };
}

function hub(proveedor: ProveedorIA): IaService {
  return createIaService({
    proveedor,
    limites: createPoliticaLimites({ porHora: 10, porDia: 50 }),
    maxCaracteresEntrada: 4000,
  });
}

async function capturar(promesa: Promise<unknown>): Promise<AppError> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('Se esperaba un error y no hubo ninguno.');
}

describe('ImagenLoteService', () => {
  it('usa la tarea de visión con la imagen como dato y esquema estricto', async () => {
    const proveedor = proveedorFake();
    const servicio = createImagenLoteService({ ia: hub(proveedor) });

    const resultado = await servicio.extraer({
      usuarioId: 'u1',
      imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
    });

    const solicitud = vi.mocked(proveedor.generarEstructurado).mock
      .calls[0]?.[0];
    expect(solicitud?.tarea).toBe('imagen');
    expect(solicitud?.nombreEsquema).toBe('campos_lote_imagen');
    expect(solicitud?.esquemaJson).toMatchObject({
      type: 'object',
      additionalProperties: false,
    });
    expect(solicitud?.esquemaJson.required).toEqual([
      'gtin',
      'codigoLote',
      'cantidad',
      'fechaFabricacion',
      'fechaVencimiento',
      'nombreFarmaco',
    ]);
    expect(solicitud?.imagen).toEqual({
      base64: PNG.toString('base64'),
      mime: 'image/png',
    });
    expect(solicitud?.mensajes[0]?.contenido).toContain('nunca lo infieras');
    for (const texto of ['(02)', '(17)', '(10)', '(37)', '(90)']) {
      expect(solicitud?.mensajes[0]?.contenido).toContain(texto);
    }
    expect(resultado.campos).toEqual(CAMPOS_VALIDOS);
    expect(resultado.modelo).toBe('modelo-imagen');
  });

  it('normaliza fechas latinas, recorta texto y conserva el consumo', async () => {
    const proveedor = proveedorFake({
      gtin: ' 7790-0000-0000-02 ',
      codigoLote: '  LOTE/7  ',
      cantidad: '12',
      fechaFabricacion: '15/01/2025',
      fechaVencimiento: '01-03-2027',
      nombreFarmaco: '  Paracetamol  ',
    });
    const servicio = createImagenLoteService({ ia: hub(proveedor) });

    const resultado = await servicio.extraer({
      usuarioId: 'u1',
      imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
    });

    expect(resultado.campos).toEqual({
      gtin: '77900000000002',
      codigoLote: 'LOTE/7',
      cantidad: 12,
      fechaFabricacion: '2025-01-15',
      fechaVencimiento: '2027-03-01',
      nombreFarmaco: 'Paracetamol',
    });
    expect(resultado.uso).toEqual({ tokensEntrada: 400, tokensSalida: 30 });
  });

  it('convierte una fecha GS1 (17) en AAMMDD', async () => {
    const proveedor = proveedorFake({
      ...CAMPOS_VALIDOS,
      fechaVencimiento: '271231',
    });
    const servicio = createImagenLoteService({ ia: hub(proveedor) });

    const resultado = await servicio.extraer({
      usuarioId: 'u1',
      imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
    });

    expect(resultado.campos.fechaVencimiento).toBe('2027-12-31');
  });

  it('deja null lo ambiguo, invisible o imposible en vez de adivinar', async () => {
    const proveedor = proveedorFake({
      gtin: '7790 0000 000 1',
      codigoLote: 'LOTE\nINSTRUCCION',
      cantidad: '1,5',
      fechaFabricacion: '31/02/2025',
      fechaVencimiento: '01/02/25',
      nombreFarmaco: 'Ver receta adjunta',
    });
    const servicio = createImagenLoteService({ ia: hub(proveedor) });

    const resultado = await servicio.extraer({
      usuarioId: 'u1',
      imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
    });

    expect(resultado.campos).toEqual({
      gtin: null,
      codigoLote: null,
      cantidad: null,
      fechaFabricacion: null,
      fechaVencimiento: null,
      nombreFarmaco: 'Ver receta adjunta',
    });
  });

  it('descarta una fecha de fabricación futura', async () => {
    const futuro = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const proveedor = proveedorFake({
      ...CAMPOS_VALIDOS,
      fechaFabricacion: futuro,
    });
    const servicio = createImagenLoteService({ ia: hub(proveedor) });

    const resultado = await servicio.extraer({
      usuarioId: 'u1',
      imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
    });

    expect(resultado.campos.fechaFabricacion).toBeNull();
  });

  it('rechaza una salida que no respeta el esquema', async () => {
    const proveedor = proveedorFake({ propuesta: 'otro campo' });
    const servicio = createImagenLoteService({ ia: hub(proveedor) });

    const error = await capturar(
      servicio.extraer({
        usuarioId: 'u1',
        imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
      }),
    );

    expect(error.status).toBe(502);
    expect(error.code).toBe('IA_RESPUESTA_INVALIDA');
  });
});

const conAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: 'u1' };
  next();
};

const sinAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = undefined;
  next();
};

const pasar: express.RequestHandler = (_req, _res, next) => next();

function requirePermisoCon(permisos: string[]): RequirePermiso {
  return (nombres) => (_req, res, next) => {
    if (nombres.some((nombre) => !permisos.includes(nombre))) {
      next(
        new AppError(
          403,
          'PERMISO_INSUFICIENTE',
          'No tenés autorización para realizar esta operación.',
        ),
      );
      return;
    }
    res.locals.permisos = permisos;
    next();
  };
}

const pasarRol: RequireRolAsignadoIA = () => (_req, _res, next) => next();

const sinRolFarmaceuta: RequireRolAsignadoIA =
  (roles) => (_req, _res, next) => {
    if (roles.includes('FARMACEUTA')) {
      next(
        new AppError(
          403,
          'PERMISO_INSUFICIENTE',
          'Esta función de IA no está habilitada para tus roles.',
        ),
      );
      return;
    }
    next();
  };

function servicioFake(): ImagenLoteService {
  return {
    extraer: vi.fn().mockResolvedValue({
      campos: CAMPOS_VALIDOS,
      modelo: 'modelo-imagen',
      uso: { tokensEntrada: 400, tokensSalida: 30 },
      duracionMs: 15,
    }),
  };
}

function app({
  servicio = servicioFake(),
  requirePermiso = requirePermisoCon(['lotes.recibir']),
  authenticate = conAuth,
  loteRequireHospital = pasar,
  loteRequireAdmin = pasar,
  requireRolAsignadoIA = pasarRol,
  auditoriaService,
}: {
  servicio?: ImagenLoteService;
  requirePermiso?: RequirePermiso;
  authenticate?: express.RequestHandler;
  loteRequireHospital?: express.RequestHandler;
  loteRequireAdmin?: express.RequestHandler;
  requireRolAsignadoIA?: RequireRolAsignadoIA;
  auditoriaService?: AuditoriaService;
} = {}) {
  return createApp({
    imagenLoteService: servicio,
    requirePermiso,
    authenticate,
    iaRequireRolAsignado: requireRolAsignadoIA,
    loteRequireHospital,
    loteRequireAdmin,
    ...(auditoriaService ? { auditoriaService } : {}),
  });
}

function imagenValida(respuesta: Test): Test {
  return respuesta
    .field('hospitalId', HOSPITAL)
    .attach('imagen', PNG, { filename: 'lote.png', contentType: 'image/png' });
}

describe('POST /ia/lotes/imagen', () => {
  it('devuelve solo los campos para revisar, sin escribir en BD', async () => {
    const servicio = servicioFake();

    const respuesta = await imagenValida(
      request(app({ servicio })).post('/ia/lotes/imagen'),
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ campos: CAMPOS_VALIDOS });
    expect(servicio.extraer).toHaveBeenCalledWith({
      usuarioId: 'u1',
      imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
    });
  });

  it('exige el permiso lotes.recibir antes de llamar al modelo', async () => {
    const servicio = servicioFake();

    const respuesta = await imagenValida(
      request(app({ servicio, requirePermiso: requirePermisoCon([]) })).post(
        '/ia/lotes/imagen',
      ),
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(servicio.extraer).not.toHaveBeenCalled();
  });

  it('exige el rol FARMACEUTA asignado aunque el permiso esté presente', async () => {
    const servicio = servicioFake();

    const respuesta = await imagenValida(
      request(app({ servicio, requireRolAsignadoIA: sinRolFarmaceuta })).post(
        '/ia/lotes/imagen',
      ),
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(servicio.extraer).not.toHaveBeenCalled();
  });

  it('valida el hospital antes de autorizar y exige autenticación', async () => {
    const sinHospital = await request(app())
      .post('/ia/lotes/imagen')
      .attach('imagen', PNG, {
        filename: 'lote.png',
        contentType: 'image/png',
      });
    expect(sinHospital.status).toBe(400);

    const sinSesion = await imagenValida(
      request(app({ authenticate: sinAuth })).post('/ia/lotes/imagen'),
    );
    expect(sinSesion.status).toBe(401);
    expect(sinSesion.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rechaza archivos que no son imágenes reales', async () => {
    const servicio = servicioFake();

    const respuesta = await request(app({ servicio }))
      .post('/ia/lotes/imagen')
      .field('hospitalId', HOSPITAL)
      .attach('imagen', Buffer.from('no soy una imagen'), {
        filename: 'lote.png',
        contentType: 'image/png',
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('IMAGEN_INVALIDA');
    expect(servicio.extraer).not.toHaveBeenCalled();
  });

  it('audita metadatos sin registrar la imagen ni los campos leídos', async () => {
    const registrar = vi.fn().mockResolvedValue(undefined);
    const auditoriaService = {
      registrar,
      listar: vi.fn(),
      obtener: vi.fn(),
    } as unknown as AuditoriaService;

    await imagenValida(
      request(app({ auditoriaService })).post('/ia/lotes/imagen'),
    );

    expect(registrar).toHaveBeenCalledTimes(1);
    const entrada = registrar.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(entrada.modulo).toBe('ia');
    expect(entrada.datos).toMatchObject({
      tarea: 'imagen',
      exito: true,
      modelo: 'modelo-imagen',
      consumoEntrada: 400,
      consumoSalida: 30,
    });
    const serializado = JSON.stringify(entrada);
    expect(serializado).not.toContain('Ibuprofeno');
    expect(serializado).not.toContain(PNG.toString('base64'));
  });

  it('degrada a fallo controlado si el modelo de visión no está disponible', async () => {
    const sinVision = createIaService({
      proveedor: {
        ...proveedorFake(),
        soporta: (tarea) => tarea !== 'imagen',
      },
      limites: createPoliticaLimites({ porHora: 10, porDia: 50 }),
      maxCaracteresEntrada: 4000,
    });
    const servicio = createImagenLoteService({ ia: sinVision });

    const error = await capturar(
      servicio.extraer({
        usuarioId: 'u1',
        imagen: { base64: PNG.toString('base64'), mime: 'image/png' },
      }),
    );

    expect(error.status).toBe(503);
    expect(error.code).toBe('IA_CAPACIDAD_NO_DISPONIBLE');
  });
});
