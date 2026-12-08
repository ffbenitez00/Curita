import type { RequestHandler } from 'express';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  createRequireActor,
  createRequireGlobalRole,
  createRequirePermiso,
} from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { validateBody } from '../src/middleware/validate.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

/** Id de vista del header `X-Rol-Activo`, mismo formato que el client. */
const ID_VISTA = (idRol: string, idHospital: string | null) =>
  `${idRol}:${idHospital ?? 'global'}`;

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
    const res = await request(appWith('SUPER_ADMIN', null))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('rechaza 403 si el rol está asignado a un hospital', async () => {
    const res = await request(appWith('SUPER_ADMIN', 'hospital-1'))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'hospital-1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 si el rol global no está permitido', async () => {
    const res = await request(appWith('HOSPITAL_ADMIN', null))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 sin asignaciones', async () => {
    const res = await request(appWith(null, null))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(403);
  });

  it('rechaza 403 si falta res.locals.auth', async () => {
    const res = await request(appWith('SUPER_ADMIN', null, false))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

type ActorDeps = Parameters<typeof createRequireActor>[0];

type RolAsignado = {
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
};

function actorDeps(
  overrides: {
    roles?: RolAsignado[];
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
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
      personaId: 'p9',
    });
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdParam: 'hospitalId',
    });

    const res = await request(appWithActor(actor))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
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
      roles: [{ idRol: 'r1', rolNombre: 'PACIENTE', idHospital: null }],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 si el hospital del path no esta asignado', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdParam: 'hospitalId',
    });

    const res = await request(appWithActor(actor))
      .get('/x/h2')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 sin res.locals.auth', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor, false))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
  });

  it('exige el rol global solo si idHospital es null', async () => {
    const global = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'SUPER_ADMIN', idHospital: null }],
    });
    const actor = createRequireActor(global)({ rolGlobal: ['SUPER_ADMIN'] });
    const res = await request(appWithActor(actor))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(200);

    // El mismo rol pero asignado a un hospital no cuenta como global.
    const acotado = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'SUPER_ADMIN', idHospital: 'h1' }],
    });
    const actorAcotado = createRequireActor(acotado)({
      rolGlobal: ['SUPER_ADMIN'],
    });
    const resAcotado = await request(appWithActor(actorAcotado))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(resAcotado.status).toBe(403);
  });

  it('sin hospitalIdParam toma el hospital de la vista activa', async () => {
    const deps = actorDeps({
      roles: [
        { idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' },
        { idRol: 'r2', rolNombre: 'ENFERMERO', idHospital: 'h2' },
      ],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor))
      .get('/x/cualquiera')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
    // El actor ES la vista activa: el otro rol asignado no se expone.
    expect(res.body.roles).toEqual(['MEDICO']);
  });

  it('idPersona es null si el usuario no tiene persona', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
      personaId: null,
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor))
      .get('/x/cualquiera')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body.idPersona).toBeNull();
  });

  it('sin roles ni rolGlobal solo exige la vista activa', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({});

    const res = await request(appWithActor(actor))
      .get('/x/cualquiera')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body.roles).toEqual(['MEDICO']);
  });

  it('rechaza 403 sin header de vista (ROL_NO_SELECCIONADO)', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({ roles: ['MEDICO'] });

    const res = await request(appWithActor(actor)).get('/x/h1');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ROL_NO_SELECCIONADO');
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
    roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
  });

  it('toma el hospital del query', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
    });

    const res = await request(appWithActor(actor))
      .get('/x/ignorado?hospitalId=h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
  });

  it('rechaza 403 si el hospital del query no esta asignado', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
    });

    const res = await request(appWithActor(actor))
      .get('/x/ignorado?hospitalId=h2')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
  });

  it('rechaza 403 si el query no trae hospital', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
    });

    const res = await request(appWithActor(actor))
      .get('/x/ignorado')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
  });
});

describe('createRequireActor con hospitalIdOpcional', () => {
  it('sin hospital en el query usa el de la vista (global queda null)', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'PACIENTE', idHospital: null }],
    });
    const actor = createRequireActor(deps)({
      roles: ['PACIENTE'],
      hospitalIdQuery: 'hospitalId',
      hospitalIdOpcional: true,
      permitirAlcanceGlobal: true,
    });

    const res = await request(appWithActor(actor))
      .get('/x/ignorado')
      .set('X-Rol-Activo', ID_VISTA('r1', null));

    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBeNull();
  });

  it('con hospital en el query sigue validando la asignacion', async () => {
    const deps = actorDeps({
      roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
    });
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdQuery: 'hospitalId',
      hospitalIdOpcional: true,
    });

    const res = await request(appWithActor(actor))
      .get('/x/ignorado?hospitalId=h2')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));

    expect(res.status).toBe(403);
  });
});

describe('createRequireActor con hospitalIdBody', () => {
  const deps = actorDeps({
    roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
  });

  it('toma el hospital del body', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdBody: 'hospitalId',
    });

    const res = await request(appPost(actor))
      .post('/x/ignorado')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'))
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
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'))
      .send({ hospitalId: 'h1' });
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
  });

  it('rechaza 403 si el body no trae hospital', async () => {
    const actor = createRequireActor(deps)({
      roles: ['MEDICO'],
      hospitalIdBody: 'hospitalId',
    });

    const res = await request(appPost(actor))
      .post('/x/ignorado')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'))
      .send({});
    expect(res.status).toBe(403);
  });
});

type PermisoDeps = Parameters<typeof createRequirePermiso>[0];

function permisoDeps(
  overrides: {
    roles?: RolAsignado[];
    /** Permisos del rol `r1` (el principal del fake). */
    porRoles?: string[];
    /** Mapa completo de permisos por idRol (pisa `porRoles`). */
    rolesPorPermisos?: Record<string, string[]>;
  } = {},
): PermisoDeps {
  const roles = overrides.roles ?? [
    { idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' },
  ];
  const porPermiso = overrides.rolesPorPermisos
    ? new Map(
        Object.entries(overrides.rolesPorPermisos).map(([idRol, permisos]) => [
          idRol,
          permisos,
        ]),
      )
    : new Map([['r1', overrides.porRoles ?? []]]);
  return {
    usuarioRolRepository: {
      listarAsignacionesActivas: vi.fn().mockResolvedValue(roles),
    },
    permisoRepository: {
      listarNombresAgrupadosPorRol: vi.fn().mockResolvedValue(porPermiso),
    },
  };
}

function appConPermiso(deps: PermisoDeps, permisos: string[], conAuth = true) {
  const app = express();
  app.get(
    '/x',
    (_req, res, next) => {
      if (conAuth) {
        res.locals.auth = { usuarioId: 'u1' };
      }
      next();
    },
    createRequirePermiso(deps)(permisos),
    (_req, res) => res.json({ ok: true, permisos: res.locals.permisos }),
  );
  app.use(errorHandler);
  return app;
}

describe('createRequirePermiso', () => {
  it('permite si el permiso viene por rol (permiso_rol) y publica los permisos del rol activo', async () => {
    const deps = permisoDeps({ porRoles: ['pacientes.ver'] });
    const res = await request(appConPermiso(deps, ['pacientes.ver']))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, permisos: ['pacientes.ver'] });
  });

  it('los permisos directos (usuario_permiso) no se consideran', async () => {
    // El fake solo conoce `permiso_rol`: no existe canal de permisos directos.
    const deps = permisoDeps({ porRoles: [] });
    const res = await request(appConPermiso(deps, ['pacientes.ver']))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('exige todos los permisos pedidos: basta que falte uno', async () => {
    const deps = permisoDeps({
      porRoles: ['pacientes.ver', 'turnos.ver'],
    });
    const res = await request(
      appConPermiso(deps, ['pacientes.ver', 'turnos.gestionar']),
    )
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('responde 403 con requeridos, faltantes y tiene en details', async () => {
    const deps = permisoDeps({ porRoles: ['pacientes.ver'] });
    const res = await request(
      appConPermiso(deps, ['pacientes.ver', 'roles.ver']),
    )
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    const porCampo = Object.fromEntries(
      res.body.error.details.map(
        (detail: { field: string; message: string }) => [
          detail.field,
          detail.message,
        ],
      ),
    );
    expect(porCampo.requeridos).toBe('pacientes.ver, roles.ver');
    expect(porCampo.faltantes).toBe('roles.ver');
    expect(porCampo.tiene).toBe('pacientes.ver');
  });

  it('deduplica los ids de rol (mismo rol en dos hospitales)', async () => {
    const deps = permisoDeps({
      roles: [
        { idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' },
        { idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h2' },
      ],
      porRoles: ['pacientes.ver'],
    });
    const res = await request(appConPermiso(deps, ['pacientes.ver']))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));

    expect(res.status).toBe(200);
    expect(
      deps.permisoRepository.listarNombresAgrupadosPorRol,
    ).toHaveBeenCalledWith(['r1']);
  });

  it('rechaza 403 sin res.locals.auth', async () => {
    const deps = permisoDeps({ porRoles: ['pacientes.ver'] });
    const res = await request(appConPermiso(deps, ['pacientes.ver'], false))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('sin permisos pedidos pasa sin consultar los repositorios', async () => {
    const deps = permisoDeps();
    const res = await request(appConPermiso(deps, []))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(
      deps.usuarioRolRepository.listarAsignacionesActivas,
    ).not.toHaveBeenCalled();
    expect(
      deps.permisoRepository.listarNombresAgrupadosPorRol,
    ).not.toHaveBeenCalled();
  });

  it('403 ROL_NO_SELECCIONADO sin header cuando un rol cubre el permiso', async () => {
    const deps = permisoDeps({ porRoles: ['pacientes.ver'] });
    const res = await request(appConPermiso(deps, ['pacientes.ver'])).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ROL_NO_SELECCIONADO');
    expect(res.body.error.details).toEqual([
      { field: 'rolSugerido', message: ID_VISTA('r1', 'h1') },
    ]);
  });

  it('403 ROL_NO_SELECCIONADO si el rol activo no cubre pero otro rol asignado sí', async () => {
    const deps = permisoDeps({
      roles: [
        { idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' },
        { idRol: 'r2', rolNombre: 'ENFERMERO', idHospital: 'h2' },
      ],
      rolesPorPermisos: {
        r1: ['turnos.ver'],
        r2: ['pacientes.ver'],
      },
    });
    const res = await request(appConPermiso(deps, ['pacientes.ver']))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ROL_NO_SELECCIONADO');
    expect(res.body.error.details).toEqual([
      { field: 'rolSugerido', message: ID_VISTA('r2', 'h2') },
    ]);
  });

  it('vierte PERMISO_INSUFICIENTE si ningun rol cubre aunque falte la vista', async () => {
    const deps = permisoDeps({ porRoles: ['turnos.ver'] });
    const res = await request(appConPermiso(deps, ['pacientes.ver'])).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('rechaza 403 si la vista no es una asignacion exacta del usuario', async () => {
    // El rol r1 esta asignado a h1; pedir la vista global r1 no existe.
    const deps = permisoDeps({ porRoles: ['pacientes.ver'] });
    const res = await request(appConPermiso(deps, ['pacientes.ver']))
      .get('/x')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ROL_NO_SELECCIONADO');
    expect(res.body.error.details).toEqual([
      { field: 'rolSugerido', message: ID_VISTA('r1', 'h1') },
    ]);
  });
});

describe('createRequireActor + createRequirePermiso', () => {
  function app(actor: RequestHandler, permiso: RequestHandler) {
    const app = express();
    app.get(
      '/x/:hospitalId',
      (_req, res, next) => {
        res.locals.auth = { usuarioId: 'u1' };
        next();
      },
      actor,
      permiso,
      (_req, res) => res.json({ ok: true, permisos: res.locals.permisos }),
    );
    app.use(errorHandler);
    return app;
  }

  const actorDepsMedico = actorDeps({
    roles: [{ idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' }],
  });

  it('rol pasa y falta el permiso → 403 de permiso', async () => {
    const actor = createRequireActor(actorDepsMedico)({
      roles: ['MEDICO'],
      hospitalIdParam: 'hospitalId',
    });
    const permiso = createRequirePermiso(permisoDeps({ porRoles: [] }))([
      'turnos.gestionar',
    ]);

    const res = await request(app(actor, permiso))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('permiso pasa y falta el rol → 403 de rol', async () => {
    const actor = createRequireActor(
      actorDeps({
        roles: [{ idRol: 'r1', rolNombre: 'PACIENTE', idHospital: null }],
      }),
    )({ roles: ['MEDICO'] });
    const permiso = createRequirePermiso(
      permisoDeps({ porRoles: ['pacientes.ver'] }),
    )(['pacientes.ver']);

    const res = await request(app(actor, permiso))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rol y permiso pasan → 200 con los permisos del rol activo', async () => {
    const actor = createRequireActor(actorDepsMedico)({
      roles: ['MEDICO'],
      hospitalIdParam: 'hospitalId',
    });
    const permiso = createRequirePermiso(
      permisoDeps({ porRoles: ['pacientes.ver'] }),
    )(['pacientes.ver']);

    const res = await request(app(actor, permiso))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body.permisos).toEqual(['pacientes.ver']);
  });
});

/**
 * El rol de la vista activa resuelve el alcance (`hospitalIdParam` lo ajusta a
 * su asignacion) y `permitirAlcanceGlobal` deja pasar al SUPER_ADMIN global,
 * cuya asignacion no tiene hospital. Es el combo de `hospitales.configurar`:
 * HOSPITAL_ADMIN opera solo en su hospital y SUPER_ADMIN en cualquiera.
 */
describe('createRequireActor con permitirAlcanceGlobal', () => {
  const opciones = {
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'] as string[],
    hospitalIdParam: 'hospitalId',
    permitirAlcanceGlobal: true,
  };

  it('HOSPITAL_ADMIN entra a su hospital y deja el hospital activo resuelto', async () => {
    const actor = createRequireActor(
      actorDeps({
        roles: [{ idRol: 'r1', rolNombre: 'HOSPITAL_ADMIN', idHospital: 'h1' }],
      }),
    )(opciones);

    const res = await request(appWithActor(actor))
      .get('/x/h1')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('h1');
  });

  it('HOSPITAL_ADMIN no entra a un hospital ajeno', async () => {
    const actor = createRequireActor(
      actorDeps({
        roles: [{ idRol: 'r1', rolNombre: 'HOSPITAL_ADMIN', idHospital: 'h1' }],
      }),
    )(opciones);

    const res = await request(appWithActor(actor))
      .get('/x/otro')
      .set('X-Rol-Activo', ID_VISTA('r1', 'h1'));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('SUPER_ADMIN global entra a cualquier hospital', async () => {
    const actor = createRequireActor(
      actorDeps({
        roles: [{ idRol: 'r1', rolNombre: 'SUPER_ADMIN', idHospital: null }],
      }),
    )(opciones);

    const res = await request(appWithActor(actor))
      .get('/x/otro')
      .set('X-Rol-Activo', ID_VISTA('r1', null));
    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe('otro');
  });
});
