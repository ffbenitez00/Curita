import type { RequestHandler } from 'express';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  createRequireActor,
  createRequireGlobalRole,
} from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { validateBody } from '../src/middleware/validate.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function appWith(
  rolNombre: string | null,
  idHospital: string | null,
  conAuth = true,
) {
  const repo = {
    listarAsignacionesActivas: vi
      .fn()
      .mockResolvedValue(
        rolNombre ? [{ idRol: 'r1', rolNombre, idHospital }] : [],
      ),
  } as unknown as UsuarioRolRepository;
  const app = express();
  app.get(
    '/x',
    (_req, res, next) => {
      if (conAuth) {
        res.locals.auth = { usuarioId: 'u1' };
      }
      next();
    },
    createRequireGlobalRole(repo)(['SUPER_ADMIN']),
    (_req, res) => res.json({ ok: true }),
  );
  app.use(errorHandler);
  return app;
}

describe('createRequireGlobalRole', () => {
  it('permite SUPER_ADMIN global', async () => {
    const res = await request(appWith('SUPER_ADMIN', null)).get('/x');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('rechaza 403 si el rol está asignado a un hospital', async () => {
    const res = await request(appWith('SUPER_ADMIN', 'hospital-1')).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 si el rol global no está permitido', async () => {
    const res = await request(appWith('HOSPITAL_ADMIN', null)).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 sin asignaciones', async () => {
    const res = await request(appWith(null, null)).get('/x');
    expect(res.status).toBe(403);
  });

  it('rechaza 403 si falta res.locals.auth', async () => {
    const res = await request(appWith('SUPER_ADMIN', null, false)).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

type ActorDeps = Parameters<typeof createRequireActor>[0];

function actorDeps(
  overrides: {
    roles?: { rolNombre: string; idHospital: string | null }[];
    personaId?: string | null;
  } = {},
) {
  const usuarioRol = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue(overrides.roles ?? []),
  } as unknown as UsuarioRolRepository;
  // `UsuarioActivo` expone el id de la persona como `personaId`, no `idPersona`.
  const usuarioRepository = {
    buscarActivoPorId: vi.fn().mockResolvedValue({
      id: 'u1',
      personaId: overrides.personaId ?? null,
    }),
  };
  return {
    usuarioRolRepository: usuarioRol,
    usuarioRepository,
    personaRepository: {},
    pacienteRepository: {},
  } as unknown as ActorDeps;
}

function appWithActor(actor: RequestHandler, conAuth = true) {
  const app = express();
  app.get(
    '/x/:hospitalId',
    (_req, res, next) => {
      if (conAuth) {
        res.locals.auth = { usuarioId: 'u1' };
      }
      next();
    },
    actor,
    (_req, res) => {
      res.json(res.locals.actor);
    },
  );
  app.use(errorHandler);
  return app;
}

describe('createRequireActor', () => {
  it('expone el actor con su idPersona y hospital activo', async () => {
    const deps = actorDeps({
      roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
      personaId: 'p9',
    });
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdParam: 'hospitalId',
    });

    const res = await request(appWithActor(actor)).get('/x/h1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      usuarioId: 'u1',
      idPersona: 'p9',
      roles: ['MEDICO'],
      rolesGlobal: [],
      idHospitalActivo: 'h1',
    });
  });

  it('rechaza 403 si el actor no tiene el rol requerido', async () => {
    const deps = actorDeps({
      roles: [{ rolNombre: 'PACIENTE', idHospital: null }],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor)).get('/x/h1');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 si el hospital del path no esta asignado', async () => {
    const deps = actorDeps({
      roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdParam: 'hospitalId',
    });

    const res = await request(appWithActor(actor)).get('/x/h2');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 sin res.locals.auth', async () => {
    const deps = actorDeps({
      roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor, false)).get('/x/h1');
    expect(res.status).toBe(403);
  });

  it('exige el rol global solo si idHospital es null', async () => {
    const global = actorDeps({
      roles: [{ rolNombre: 'SUPER_ADMIN', idHospital: null }],
    });
    const actor = createRequireActor(global)({ rolGlobal: ['SUPER_ADMIN'] });
    const res = await request(appWithActor(actor)).get('/x/h1');
    expect(res.status).toBe(200);

    // El mismo rol pero asignado a un hospital no cuenta como global.
    const acotado = actorDeps({
      roles: [{ rolNombre: 'SUPER_ADMIN', idHospital: 'h1' }],
    });
    const actorAcotado = createRequireActor(acotado)({
      rolGlobal: ['SUPER_ADMIN'],
    });
    const resAcotado = await request(appWithActor(actorAcotado)).get('/x/h1');
    expect(resAcotado.status).toBe(403);
  });

  it('sin hospitalIdParam toma el primer hospital asignado', async () => {
    const deps = actorDeps({
      roles: [
        { rolNombre: 'MEDICO', idHospital: 'h1' },
        { rolNombre: 'ENFERMERO', idHospital: 'h2' },
      ],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor)).get('/x/cualquiera');
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
    expect(res.body.roles).toEqual(['MEDICO', 'ENFERMERO']);
  });

  it('idPersona es null si el usuario no tiene persona', async () => {
    const deps = actorDeps({
      roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
      personaId: null,
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor)).get('/x/cualquiera');
    expect(res.status).toBe(200);
    expect(res.body.idPersona).toBeNull();
  });

  it('sin roles ni rolGlobal solo exige autenticacion', async () => {
    const deps = actorDeps({ roles: [] });
    const actor = createRequireActor(deps)({});

    const res = await request(appWithActor(actor)).get('/x/cualquiera');
    expect(res.status).toBe(200);
    expect(res.body.roles).toEqual([]);
  });
});

/** Monta una ruta POST que valida el body antes de correr el middleware. */
function appPost(actor: RequestHandler) {
  const app = express();
  app.post(
    '/x/:hospitalId',
    express.json(),
    (_req, res, next) => {
      res.locals.auth = { usuarioId: 'u1' };
      next();
    },
    validateBody(z.object({ hospitalId: z.string().optional() })),
    actor,
    (_req, res) => {
      res.json(res.locals.actor);
    },
  );
  app.use(errorHandler);
  return app;
}

describe('createRequireActor con hospitalIdQuery', () => {
  const deps = actorDeps({
    roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
  });

  it('toma el hospital del query', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
    });

    const res = await request(appWithActor(actor)).get(
      '/x/ignorado?hospitalId=h1',
    );
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
  });

  it('rechaza 403 si el hospital del query no esta asignado', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
    });

    const res = await request(appWithActor(actor)).get(
      '/x/ignorado?hospitalId=h2',
    );
    expect(res.status).toBe(403);
  });

  it('rechaza 403 si el query no trae hospital', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
    });

    const res = await request(appWithActor(actor)).get('/x/ignorado');
    expect(res.status).toBe(403);
  });
});

describe('createRequireActor con hospitalIdBody', () => {
  const deps = actorDeps({
    roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
  });

  it('toma el hospital del body', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdBody: 'hospitalId',
    });

    const res = await request(appPost(actor))
      .post('/x/ignorado')
      .send({ hospitalId: 'h1' });
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
  });

  it('el body gana si el query trae otro hospital', async () => {
    // En un POST los datos van en el body: un `hospitalId` en el query no
    // debe poder pisar al del body.
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
      hospitalIdBody: 'hospitalId',
    });

    const res = await request(appPost(actor))
      .post('/x/ignorado?hospitalId=h2')
      .send({ hospitalId: 'h1' });
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
  });

  it('rechaza 403 si el body no trae hospital', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdBody: 'hospitalId',
    });

    const res = await request(appPost(actor)).post('/x/ignorado').send({});
    expect(res.status).toBe(403);
  });
});
