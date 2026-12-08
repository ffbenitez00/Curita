import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import type { PacienteService } from '../src/modules/paciente/paciente.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const USUARIO = '44444444-4444-4444-8444-444444444444';
const ID_PERSONA = '11111111-1111-4111-8111-111111111111';

const pass: express.RequestHandler = (_req, _res, next) => next();
/** Escribe el auth igual que `authenticate` en produccion. */
const conAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: USUARIO };
  next();
};
/** Igual que `requireActor` del portal: deja el actor resuelto. */
const conActorPropio: express.RequestHandler = (_req, res, next) => {
  res.locals.actor = {
    usuarioId: USUARIO,
    idPersona: ID_PERSONA,
    roles: ['PACIENTE'],
    rolesGlobal: ['PACIENTE'],
    idHospitalActivo: null,
  };
  next();
};
const unauthorized: express.RequestHandler = (_req, _res, next) =>
  next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

function buildService(
  overrides: Partial<PacienteService> = {},
): PacienteService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtener: vi.fn().mockResolvedValue({
      idPersona: ID_PERSONA,
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      fechaNacimiento: '1995-04-12',
      sexo: 'Femenino',
      telefono: '+54 299 555-0000',
      email: 'ana@example.com',
      domicilio: 'Av. Argentina 100',
      obraSocial: 'OSDE',
    }),
    disponibilidad: vi.fn().mockResolvedValue({ estado: 'disponible' }),
    obtenerPropio: vi.fn().mockResolvedValue({
      idPersona: ID_PERSONA,
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      fechaNacimiento: '1995-04-12',
      sexo: 'Femenino',
      telefono: '+54 299 555-0000',
      email: 'ana@example.com',
      domicilio: 'Av. Argentina 100',
      obraSocial: 'OSDE',
    }),
    crear: vi.fn().mockResolvedValue({ idPersona: ID_PERSONA }),
    condiciones: vi.fn().mockResolvedValue([]),
    actualizar: vi.fn().mockResolvedValue({
      idPersona: ID_PERSONA,
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      fechaNacimiento: '1995-04-12',
      sexo: 'Femenino',
      telefono: '+54 299 555-0000',
      email: 'ana@example.com',
      domicilio: 'Av. Argentina 100',
      obraSocial: 'OSDE',
    }),
    ...overrides,
  };
}

function app(
  service = buildService(),
  requirePermiso: RequirePermiso = () => pass,
  authenticate: express.RequestHandler = conAuth,
  requirePropio: express.RequestHandler = pass,
) {
  return createApp({
    pacienteService: service,
    pacientePropioRequireActor: requirePropio,
    authenticate,
    requirePermiso,
    // Los middlewares de rol de los otros modulos no intervienen acá; se
    // ponen en `pass` para no tocar la DB cuando el boot crea los defaults.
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
  });
}

describe('GET /pacientes', () => {
  it('200 con el listado paginado del service', async () => {
    const service = buildService({
      listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    });
    const res = await request(app(service)).get('/pacientes');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith({
      search: undefined,
      obraSocial: undefined,
      pagina: 1,
      porPagina: 20,
    });
  });

  it('propaga search, obraSocial y paginacion de la query', async () => {
    const service = buildService();
    const res = await request(app(service))
      .get('/pacientes')
      .query({ search: 'dest', obraSocial: 'OSDE', pagina: 2, porPagina: 10 });

    expect(res.status).toBe(200);
    expect(service.listar).toHaveBeenCalledWith({
      search: 'dest',
      obraSocial: 'OSDE',
      pagina: 2,
      porPagina: 10,
    });
  });

  it('400 con porPagina fuera de rango', async () => {
    const service = buildService();
    const res = await request(app(service))
      .get('/pacientes')
      .query({ porPagina: 101 });
    expect(res.status).toBe(400);
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('401 sin autenticar', async () => {
    const res = await request(
      app(buildService(), () => pass, unauthorized),
    ).get('/pacientes');
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso pacientes.ver', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      '/pacientes',
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });
});

describe('GET /pacientes/mio', () => {
  it('200 con la ficha propia resuelta por el actor', async () => {
    const service = buildService();
    const res = await request(
      app(
        service,
        requirePermisoCon(['pacientes.propio'], 'PACIENTE'),
        conAuth,
        conActorPropio,
      ),
    )
      .get('/pacientes/mio')
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(200);
    expect(res.body.idPersona).toBe(ID_PERSONA);
    expect(service.obtenerPropio).toHaveBeenCalledWith(
      expect.objectContaining({ idPersona: ID_PERSONA }),
    );
  });

  it('403 sin el permiso pacientes.propio', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon([], 'PACIENTE'), conAuth, conActorPropio),
    )
      .get('/pacientes/mio')
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(service.obtenerPropio).not.toHaveBeenCalled();
  });
});

describe('catálogo de pacientes: guarda de rol', () => {
  it('403 para PACIENTE aunque tenga pacientes.ver', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon(['pacientes.ver'], 'PACIENTE')),
    )
      .get('/pacientes')
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('403 para PACIENTE en la ficha de otro paciente', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon(['pacientes.ver'], 'PACIENTE')),
    )
      .get(`/pacientes/${ID_PERSONA}`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(service.obtener).not.toHaveBeenCalled();
  });

  it('200 para MEDICO con pacientes.ver', async () => {
    const service = buildService();
    const res = await request(
      app(service, requirePermisoCon(['pacientes.ver'], 'MEDICO')),
    )
      .get('/pacientes')
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(200);
  });
});

describe('GET /pacientes/:idPersona', () => {
  it('200 con la ficha del paciente', async () => {
    const service = buildService();
    const res = await request(app(service)).get(`/pacientes/${ID_PERSONA}`);

    expect(res.status).toBe(200);
    expect(res.body.idPersona).toBe(ID_PERSONA);
    expect(res.body.apellido).toBe('Destéfano');
    expect(service.obtener).toHaveBeenCalledWith(ID_PERSONA);
  });

  it('400 con id que no es uuid', async () => {
    const res = await request(app()).get('/pacientes/no-es-uuid');
    expect(res.status).toBe(400);
  });

  it('404 cuando el service no encuentra el paciente', async () => {
    const service = buildService({
      obtener: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            404,
            'PACIENTE_NO_ENCONTRADO',
            'El paciente no existe o está dado de baja.',
          ),
        ),
    });
    const res = await request(app(service)).get(`/pacientes/${ID_PERSONA}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PACIENTE_NO_ENCONTRADO');
  });

  it('403 sin el permiso pacientes.ver', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      `/pacientes/${ID_PERSONA}`,
    );

    expect(res.status).toBe(403);
    expect(service.obtener).not.toHaveBeenCalled();
  });
});

describe('GET /pacientes/:idPersona/condiciones', () => {
  it('200 con las condiciones derivadas de estudios aceptados', async () => {
    const condiciones = [
      {
        id: 'c1',
        nombre: 'Hipertensión',
        tipo: 'Crónica',
        descripcion: null,
      },
    ];
    const service = buildService({
      condiciones: vi.fn().mockResolvedValue(condiciones),
    });
    const res = await request(app(service)).get(
      `/pacientes/${ID_PERSONA}/condiciones`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ condiciones });
    expect(service.condiciones).toHaveBeenCalledWith(ID_PERSONA);
  });

  it('400 con id que no es uuid', async () => {
    const res = await request(app()).get('/pacientes/no-es-uuid/condiciones');
    expect(res.status).toBe(400);
  });

  it('403 sin el permiso pacientes.ver', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([]))).get(
      `/pacientes/${ID_PERSONA}/condiciones`,
    );

    expect(res.status).toBe(403);
    expect(service.condiciones).not.toHaveBeenCalled();
  });
});

describe('POST /pacientes', () => {
  it('201 y delega el body (sin documento no crea)', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/pacientes').send({
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      sexo: 'Femenino',
      obraSocial: 'OSDE',
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ idPersona: ID_PERSONA });
    expect(service.crear).toHaveBeenCalledWith({
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      fechaNacimiento: undefined,
      sexo: 'Femenino',
      telefono: undefined,
      email: undefined,
      domicilio: undefined,
      obraSocial: 'OSDE',
    });
  });

  it('400 con body invalido (sin documento, sin sexo o documento no entero)', async () => {
    const service = buildService();
    const bodies = [
      { nombre: 'Ana', apellido: 'Destéfano', sexo: 'Femenino' },
      { nombre: 'Ana', apellido: 'Destéfano', numeroDocumento: 30123456 },
      {
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 12.5,
        sexo: 'Femenino',
      },
      {
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: -1,
        sexo: 'Femenino',
      },
      {
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 30123456,
        sexo: 'OtroPais',
      },
      {
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 30123456,
        sexo: 'Femenino',
        email: 'no-es-email',
      },
    ];
    for (const body of bodies) {
      const res = await request(app(service)).post('/pacientes').send(body);
      expect(res.status).toBe(400);
    }
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('400 con body invalido aunque el permiso falte (validacion primero)', async () => {
    const res = await request(app(buildService(), requirePermisoCon([])))
      .post('/pacientes')
      .send({});
    expect(res.status).toBe(400);
  });

  it('401 sin autenticar', async () => {
    const res = await request(app(buildService(), () => pass, unauthorized))
      .post('/pacientes')
      .send({
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 30123456,
        sexo: 'Femenino',
      });
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso pacientes.gestionar', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .post('/pacientes')
      .send({
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 30123456,
        sexo: 'Femenino',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('409 cuando el service reporta un documento duplicado', async () => {
    const service = buildService({
      crear: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            409,
            'DOCUMENTO_DUPLICADO',
            'El número de documento ya está registrado.',
          ),
        ),
    });
    const res = await request(app(service)).post('/pacientes').send({
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      sexo: 'Femenino',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DOCUMENTO_DUPLICADO');
  });
});

describe('POST /personas', () => {
  it('201 y crea la persona con telefono de contacto', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/personas').send({
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      sexo: 'Femenino',
      telefono: '+54 299 555-0000',
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ idPersona: ID_PERSONA });
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        numeroDocumento: 30123456,
        telefono: '+54 299 555-0000',
      }),
    );
  });

  it('201 con email en lugar de telefono', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/personas').send({
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      sexo: 'Femenino',
      email: 'ana@example.com',
    });

    expect(res.status).toBe(201);
  });

  it('400 sin telefono ni email', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/personas').send({
      nombre: 'Ana',
      apellido: 'Destéfano',
      numeroDocumento: 30123456,
      sexo: 'Femenino',
    });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('400 con body invalido aunque el permiso falte (validacion primero)', async () => {
    const res = await request(app(buildService(), requirePermisoCon([])))
      .post('/personas')
      .send({});
    expect(res.status).toBe(400);
  });

  it('401 sin autenticar', async () => {
    const res = await request(app(buildService(), () => pass, unauthorized))
      .post('/personas')
      .send({
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 30123456,
        sexo: 'Femenino',
        telefono: '2995550000',
      });
    expect(res.status).toBe(401);
  });

  it('403 sin el permiso pacientes.crear', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .post('/personas')
      .send({
        nombre: 'Ana',
        apellido: 'Destéfano',
        numeroDocumento: 30123456,
        sexo: 'Femenino',
        telefono: '2995550000',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.crear).not.toHaveBeenCalled();
  });
});

describe('PATCH /pacientes/:idPersona', () => {
  const CUERPO = {
    nombre: 'Ana María',
    telefono: '+54 299 555-1111',
    obraSocial: 'IAPOS',
  };

  it('200 con la ficha actualizada y propaga el body', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/pacientes/${ID_PERSONA}`)
      .send(CUERPO);

    expect(res.status).toBe(200);
    expect(service.actualizar).toHaveBeenCalledWith(ID_PERSONA, CUERPO);
  });

  it('400 con body vacio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/pacientes/${ID_PERSONA}`)
      .send({});

    expect(res.status).toBe(400);
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('400 si intenta cambiar el documento (campo no permitido)', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/pacientes/${ID_PERSONA}`)
      .send({ numeroDocumento: 99999999 });

    expect(res.status).toBe(400);
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('403 sin pacientes.gestionar', async () => {
    const service = buildService();
    const res = await request(app(service, requirePermisoCon([])))
      .patch(`/pacientes/${ID_PERSONA}`)
      .send(CUERPO);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.actualizar).not.toHaveBeenCalled();
  });
});
