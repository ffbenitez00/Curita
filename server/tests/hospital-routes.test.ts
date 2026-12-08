import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { HospitalService } from '../src/modules/hospital/hospital.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const USUARIO = '44444444-4444-4444-8444-444444444444';

const pass: express.RequestHandler = (_req, _res, next) => next();
/** Escribe el auth igual que `authenticate` en produccion. */
const conAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: USUARIO };
  next();
};
/** Simula `hospitalRequireConfiguracion` (alcance ya validado). */
const conActor: express.RequestHandler = (_req, res, next) => {
  res.locals.actor = {
    usuarioId: USUARIO,
    idPersona: null,
    roles: ['HOSPITAL_ADMIN'],
    rolesGlobal: [],
    idHospitalActivo: HOSPITAL,
  };
  next();
};
const unauthorized: express.RequestHandler = (_req, _res, next) =>
  next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

function buildService(
  overrides: Partial<HospitalService> = {},
): HospitalService {
  return {
    listar: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: HOSPITAL }),
    actualizar: vi.fn().mockResolvedValue(undefined),
    obtenerConfiguracion: vi
      .fn()
      .mockResolvedValue({ id: HOSPITAL, minutosTolerancia: 0 }),
    actualizarConfiguracion: vi.fn().mockResolvedValue(undefined),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    reactivar: vi.fn().mockResolvedValue(undefined),
    guardarLogo: vi.fn().mockResolvedValue(undefined),
    eliminarLogo: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function app(
  service = buildService(),
  requirePermiso: RequirePermiso = () => pass,
  requireSuperAdmin: express.RequestHandler = pass,
  requireActor: express.RequestHandler = conActor,
  authenticate: express.RequestHandler = conAuth,
) {
  return createApp({
    hospitalService: service,
    authenticate,
    requirePermiso,
    hospitalRequireSuperAdmin: requireSuperAdmin,
    hospitalRequireConfiguracion: requireActor,
    // Los middlewares de rol de los otros modulos no intervienen acá; se
    // ponen en `pass` para no tocar la DB cuando el boot crea los defaults.
    estudioRequireActor: pass,
    farmacoRequireAdmin: pass,
    usuarioRequireHospital: pass,
    turnoRequireHospital: pass,
  });
}

describe('GET /hospitales', () => {
  it('responde el listado paginado del service', async () => {
    const items = [
      {
        id: HOSPITAL,
        nombre: 'Hospital Central',
        cuit: '30111111118',
        telefono: null,
        email: null,
        direccion: null,
        ciudad: null,
        provincia: null,
        minutosTolerancia: 0,
        logoUrl: '/logos/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/hospital-logo.png',
      },
    ];
    const service = buildService({
      listar: vi.fn().mockResolvedValue({ items, total: 1 }),
    });
    const res = await request(app(service)).get('/hospitales');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items, total: 1 });
    expect(service.listar).toHaveBeenCalledWith({
      pagina: 1,
      porPagina: 20,
      estado: 'activos',
    });
  });

  it('delega los filtros q y estado al service', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      '/hospitales?q=Neuquen&estado=baja&porPagina=50',
    );

    expect(res.status).toBe(200);
    expect(service.listar).toHaveBeenCalledWith({
      pagina: 1,
      porPagina: 50,
      q: 'Neuquen',
      estado: 'baja',
    });
  });

  it('rechaza un estado invalido', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/hospitales?estado=apagado');

    expect(res.status).toBe(400);
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    ).get('/hospitales');
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.ver', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      '/hospitales',
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });
});

describe('POST /hospitales', () => {
  it('201 y delega el body con tolerancia 0 por default', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/hospitales')
      .send({ nombre: 'Clínica del Valle', cuit: '30-44444444-0' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: HOSPITAL });
    expect(service.crear).toHaveBeenCalledWith({
      nombre: 'Clínica del Valle',
      cuit: '30444444440',
      telefono: undefined,
      email: undefined,
      direccion: undefined,
      ciudad: undefined,
      provincia: undefined,
      minutosTolerancia: 0,
    });
  });

  it('acepta los datos completos y la tolerancia explícita', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/hospitales').send({
      nombre: 'Clínica del Valle',
      cuit: '30-44444444-0',
      telefono: '+54 299 555-0000',
      email: 'contacto@clinica.example',
      direccion: 'Av. Argentina 100',
      ciudad: 'Neuquén',
      provincia: 'Neuquén',
      minutosTolerancia: 30,
    });

    expect(res.status).toBe(201);
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Clínica del Valle',
        cuit: '30444444440',
        minutosTolerancia: 30,
      }),
    );
  });

  it('400 con body invalido (sin nombre ni cuit)', async () => {
    const service = buildService();
    for (const body of [
      {},
      { nombre: 'X' },
      { cuit: '30-44444444-0' },
      { nombre: '', cuit: '' },
      // El dígito verificador no corresponde: 400 aunque tenga 13 caracteres.
      { nombre: 'Clínica del Valle', cuit: '30-33333333-3' },
    ]) {
      const res = await request(app(service)).post('/hospitales').send(body);
      expect(res.status).toBe(400);
    }
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('400 con body invalido aunque el permiso falte (validacion primero)', async () => {
    const res = await request(app(buildService(), requirePermisoCon([])))
      .post('/hospitales')
      .send({});
    expect(res.status).toBe(400);
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    )
      .post('/hospitales')
      .send({ nombre: 'X', cuit: '30-44444444-0' });
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.crear', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .post('/hospitales')
      .send({ nombre: 'X', cuit: '30-44444444-0' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('409 cuando el service reporta un hospital duplicado', async () => {
    const service = buildService({
      crear: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            409,
            'HOSPITAL_DUPLICADO',
            'Ya existe un hospital con ese nombre.',
          ),
        ),
    });
    const res = await request(app(service))
      .post('/hospitales')
      .send({ nombre: 'Hospital Central', cuit: '30-99999999-5' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('HOSPITAL_DUPLICADO');
  });
});

describe('PATCH /hospitales/:id', () => {
  it('204 y delega los campos parciales', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}`)
      .send({ telefono: '+54 299 123-4567' });

    expect(res.status).toBe(204);
    expect(service.actualizar).toHaveBeenCalledWith(HOSPITAL, {
      telefono: '+54 299 123-4567',
    });
  });

  it('limpia un campo con null', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}`)
      .send({ email: null });

    expect(res.status).toBe(204);
    expect(service.actualizar).toHaveBeenCalledWith(HOSPITAL, { email: null });
  });

  it('400 con body invalido', async () => {
    const service = buildService();
    for (const body of [
      { nombre: '' },
      { nombre: 'x'.repeat(101) },
      { cuit: 'x'.repeat(14) },
      // Dígito verificador inválido con máscara completa: 400.
      { cuit: '30-33333333-3' },
    ]) {
      const res = await request(app(service))
        .patch(`/hospitales/${HOSPITAL}`)
        .send(body);
      expect(res.status).toBe(400);
    }
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('400 con un id que no es uuid', async () => {
    const res = await request(app()).patch('/hospitales/no-es-uuid').send({});
    expect(res.status).toBe(400);
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    )
      .patch(`/hospitales/${HOSPITAL}`)
      .send({ nombre: 'Nuevo nombre' });
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.editar', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .patch(`/hospitales/${HOSPITAL}`)
      .send({ nombre: 'Nuevo nombre' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('404 cuando el service no encuentra el hospital', async () => {
    const service = buildService({
      actualizar: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}`)
      .send({ nombre: 'Nuevo nombre' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });

  it('409 cuando el service reporta un hospital duplicado', async () => {
    const service = buildService({
      actualizar: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            409,
            'HOSPITAL_DUPLICADO',
            'Ya existe un hospital con ese CUIT.',
          ),
        ),
    });
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}`)
      .send({ cuit: '30-99999999-5' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('HOSPITAL_DUPLICADO');
  });
});

describe('DELETE /hospitales/:id', () => {
  it('204 y delega la baja', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(`/hospitales/${HOSPITAL}`);

    expect(res.status).toBe(204);
    expect(service.darDeBaja).toHaveBeenCalledWith(HOSPITAL);
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    ).delete(`/hospitales/${HOSPITAL}`);
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.baja', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).delete(
      `/hospitales/${HOSPITAL}`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.darDeBaja).not.toHaveBeenCalled();
  });

  it('400 con un id que no es uuid', async () => {
    const res = await request(app()).delete('/hospitales/no-es-uuid');
    expect(res.status).toBe(400);
  });

  it('404 cuando el service reporta que no está activo', async () => {
    const service = buildService({
      darDeBaja: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service)).delete(`/hospitales/${HOSPITAL}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });
});

describe('POST /hospitales/:id/reactivar', () => {
  it('204 y delega la reactivación', async () => {
    const service = buildService();
    const res = await request(app(service)).post(
      `/hospitales/${HOSPITAL}/reactivar`,
    );

    expect(res.status).toBe(204);
    expect(service.reactivar).toHaveBeenCalledWith(HOSPITAL);
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    ).post(`/hospitales/${HOSPITAL}/reactivar`);
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.baja', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).post(
      `/hospitales/${HOSPITAL}/reactivar`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.reactivar).not.toHaveBeenCalled();
  });

  it('400 con un id que no es uuid', async () => {
    const res = await request(app()).post('/hospitales/no-es-uuid/reactivar');
    expect(res.status).toBe(400);
  });

  it('409 cuando el service reporta que ya está activo', async () => {
    const service = buildService({
      reactivar: vi
        .fn()
        .mockRejectedValue(
          new AppError(409, 'HOSPITAL_ACTIVO', 'El hospital ya está activo.'),
        ),
    });
    const res = await request(app(service)).post(
      `/hospitales/${HOSPITAL}/reactivar`,
    );

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('HOSPITAL_ACTIVO');
  });

  it('404 cuando el service reporta que no existe', async () => {
    const service = buildService({
      reactivar: vi
        .fn()
        .mockRejectedValue(
          new AppError(404, 'HOSPITAL_NO_ENCONTRADO', 'El hospital no existe.'),
        ),
    });
    const res = await request(app(service)).post(
      `/hospitales/${HOSPITAL}/reactivar`,
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });
});

describe('POST /hospitales/:id/logo', () => {
  it('204 y guarda el buffer del archivo adjunto', async () => {
    const service = buildService();
    const buffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02, 0x03,
    ]);

    const res = await request(app(service))
      .post(`/hospitales/${HOSPITAL}/logo`)
      .attach('logo', buffer, {
        filename: 'logo.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(204);
    expect(service.guardarLogo).toHaveBeenCalledWith(HOSPITAL, buffer);
  });

  it('400 si no viene el campo `logo`', async () => {
    const service = buildService();
    const res = await request(app(service)).post(
      `/hospitales/${HOSPITAL}/logo`,
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ARCHIVO_REQUERIDO');
    expect(service.guardarLogo).not.toHaveBeenCalled();
  });

  it('400 si el archivo no es una imagen PNG', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/hospitales/${HOSPITAL}/logo`)
      .attach('logo', Buffer.from('hola'), {
        filename: 'logo.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FORMATO_INVALIDO');
    expect(service.guardarLogo).not.toHaveBeenCalled();
  });

  it('413 si el archivo supera los 2 MB', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/hospitales/${HOSPITAL}/logo`)
      .attach('logo', Buffer.alloc(2 * 1024 * 1024 + 1), {
        filename: 'logo.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('ARCHIVO_DEMASIADO_GRANDE');
    expect(service.guardarLogo).not.toHaveBeenCalled();
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    )
      .post(`/hospitales/${HOSPITAL}/logo`)
      .attach('logo', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'logo.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.configurar', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .post(`/hospitales/${HOSPITAL}/logo`)
      .attach('logo', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'logo.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.guardarLogo).not.toHaveBeenCalled();
  });

  it('404 cuando el service reporta que el hospital no está activo', async () => {
    const service = buildService({
      guardarLogo: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service))
      .post(`/hospitales/${HOSPITAL}/logo`)
      .attach('logo', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'logo.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });
});

describe('DELETE /hospitales/:id/logo', () => {
  it('204 y delega la eliminación', async () => {
    const service = buildService();
    const res = await request(app(service)).delete(
      `/hospitales/${HOSPITAL}/logo`,
    );

    expect(res.status).toBe(204);
    expect(service.eliminarLogo).toHaveBeenCalledWith(HOSPITAL);
  });

  it('404 cuando el service reporta que el hospital no está activo', async () => {
    const service = buildService({
      eliminarLogo: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service)).delete(
      `/hospitales/${HOSPITAL}/logo`,
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });
});

describe('GET /hospitales/:id/configuracion', () => {
  it('responde 200 con la configuracion actual', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/hospitales/${HOSPITAL}/configuracion`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: HOSPITAL, minutosTolerancia: 0 });
    expect(service.obtenerConfiguracion).toHaveBeenCalledWith(HOSPITAL);
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    ).get(`/hospitales/${HOSPITAL}/configuracion`);
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.configurar', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      `/hospitales/${HOSPITAL}/configuracion`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.obtenerConfiguracion).not.toHaveBeenCalled();
  });

  it('404 cuando el service no encuentra el hospital', async () => {
    const service = buildService({
      obtenerConfiguracion: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service)).get(
      `/hospitales/${HOSPITAL}/configuracion`,
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });

  it('400 con id que no es uuid', async () => {
    const res = await request(app()).get(
      '/hospitales/no-es-uuid/configuracion',
    );
    expect(res.status).toBe(400);
  });

  it('sin permiso ni siquiera valida el id', async () => {
    const res = await request(app(buildService(), requirePermisoCon([]))).get(
      '/hospitales/no-es-uuid/configuracion',
    );
    expect(res.status).toBe(403);
  });
});

describe('PATCH /hospitales/:id/configuracion', () => {
  it('responde 204 y delega la tolerancia', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}/configuracion`)
      .send({ minutosTolerancia: 30 });

    expect(res.status).toBe(204);
    expect(service.actualizarConfiguracion).toHaveBeenCalledWith(HOSPITAL, {
      minutosTolerancia: 30,
    });
  });

  it('acepta tolerancia 0 (sin espera)', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}/configuracion`)
      .send({ minutosTolerancia: 0 });

    expect(res.status).toBe(204);
    expect(service.actualizarConfiguracion).toHaveBeenCalledWith(HOSPITAL, {
      minutosTolerancia: 0,
    });
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, pass, conActor, unauthorized),
    )
      .patch(`/hospitales/${HOSPITAL}/configuracion`)
      .send({ minutosTolerancia: 30 });
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso hospitales.configurar', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .patch(`/hospitales/${HOSPITAL}/configuracion`)
      .send({ minutosTolerancia: 30 });

    expect(res.status).toBe(403);
    expect(service.actualizarConfiguracion).not.toHaveBeenCalled();
  });

  it('400 con tolerancia fuera de rango o no entera', async () => {
    const service = buildService();
    for (const body of [
      { minutosTolerancia: -1 },
      { minutosTolerancia: 301 },
      { minutosTolerancia: 10.5 },
      { minutosTolerancia: 'treinta' },
      {},
    ]) {
      const res = await request(app(service))
        .patch(`/hospitales/${HOSPITAL}/configuracion`)
        .send(body);
      expect(res.status).toBe(400);
    }
    expect(service.actualizarConfiguracion).not.toHaveBeenCalled();
  });

  it('404 cuando el service no encuentra el hospital', async () => {
    const service = buildService({
      actualizarConfiguracion: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service))
      .patch(`/hospitales/${HOSPITAL}/configuracion`)
      .send({ minutosTolerancia: 30 });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('HOSPITAL_NO_ENCONTRADO');
  });
});
