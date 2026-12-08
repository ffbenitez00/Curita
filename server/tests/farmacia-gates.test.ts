import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  createRequireActor,
  type ActorDependencies,
  type ActorOpciones,
} from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { validateBody } from '../src/middleware/validate.js';
import { farmacoOpciones } from '../src/modules/farmaco/farmaco.dependencies.js';
import { loteOpciones } from '../src/modules/lote/lote.dependencies.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

const H1 = '11111111-1111-4111-8111-111111111111';
const H2 = '22222222-2222-4222-8222-222222222222';

type RolAsignado = {
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
};

/** Mismo formato que el header `X-Rol-Activo` del client. */
const ID_VISTA = (idRol: string, idHospital: string | null) =>
  `${idRol}:${idHospital ?? 'global'}`;

function rol(rolNombre: string, idHospital: string | null): RolAsignado {
  return { idRol: 'r1', rolNombre, idHospital };
}

/**
 * `createRequireActor` real con los repositorios fake: el actor es la unica
 * asignacion `rol` (mismo patron que `authorize-middleware.test.ts`). Asi los
 * tests ejercitan la configuracion real de `loteOpciones` / `farmacoOpciones`.
 */
function actorDeps(asignacion: RolAsignado): ActorDependencies {
  return {
    usuarioRolRepository: {
      listarAsignacionesActivas: vi.fn().mockResolvedValue([asignacion]),
    } as unknown as UsuarioRolRepository,
    usuarioRepository: {
      buscarActivoPorId: vi
        .fn()
        .mockResolvedValue({ id: 'u1', personaId: null }),
    },
    personaRepository: {},
    pacienteRepository: {},
  } as unknown as ActorDependencies;
}

/**
 * Monta el gate sobre un `GET /recurso` (lee el hospital del query) y un
 * `POST /recurso` (lo lee del body ya validado).
 */
function appConGate(opciones: ActorOpciones, asignacion: RolAsignado) {
  const gate = createRequireActor(actorDeps(asignacion))(opciones);
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.locals.auth = { usuarioId: 'u1' };
    next();
  });
  app.get('/recurso', gate, (_req, res) => res.json(res.locals.actor));
  app.post(
    '/recurso',
    validateBody(z.object({ hospitalId: z.string().optional() })),
    gate,
    (_req, res) => res.json(res.locals.actor),
  );
  app.use(errorHandler);
  return app;
}

function get(opciones: ActorOpciones, asignacion: RolAsignado, query = '') {
  return request(appConGate(opciones, asignacion))
    .get(`/recurso${query}`)
    .set('X-Rol-Activo', ID_VISTA(asignacion.idRol, asignacion.idHospital));
}

function post(
  opciones: ActorOpciones,
  asignacion: RolAsignado,
  body: Record<string, unknown>,
) {
  return request(appConGate(opciones, asignacion))
    .post('/recurso')
    .set('X-Rol-Activo', ID_VISTA(asignacion.idRol, asignacion.idHospital))
    .send(body);
}

describe('loteOpciones.hospital (lotes/recetas del hospital)', () => {
  it('FARMACEUTA opera en su hospital (query)', async () => {
    const res = await get(
      loteOpciones.hospital,
      rol('FARMACEUTA', H1),
      `?hospitalId=${H1}`,
    );

    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe(H1);
    expect(res.body.roles).toEqual(['FARMACEUTA']);
  });

  it('FARMACEUTA queda 403 en un hospital ajeno', async () => {
    const res = await get(
      loteOpciones.hospital,
      rol('FARMACEUTA', H1),
      `?hospitalId=${H2}`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('FARMACEUTA recibe stock en su hospital (body)', async () => {
    const res = await post(loteOpciones.hospital, rol('FARMACEUTA', H1), {
      hospitalId: H1,
    });

    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe(H1);
  });

  it('FARMACEUTA queda 403 al recibir en un hospital ajeno (body)', async () => {
    const res = await post(loteOpciones.hospital, rol('FARMACEUTA', H1), {
      hospitalId: H2,
    });

    expect(res.status).toBe(403);
  });

  it('SUPER_ADMIN global opera en cualquier hospital (alcance global)', async () => {
    const res = await get(
      loteOpciones.hospital,
      rol('SUPER_ADMIN', null),
      `?hospitalId=${H2}`,
    );

    expect(res.status).toBe(200);
    expect(res.body.idHospitalActivo).toBe(H2);
  });
});

describe('loteOpciones.recetasTodas (Recetas del sistema)', () => {
  it('SUPER_ADMIN, FARMACEUTA y AUDITOR pueden listar recetas ajenas', async () => {
    const permitidos: RolAsignado[] = [
      rol('SUPER_ADMIN', null),
      rol('FARMACEUTA', H1),
      rol('AUDITOR', H1),
    ];
    for (const asignacion of permitidos) {
      const res = await get(
        loteOpciones.recetasTodas,
        asignacion,
        `?hospitalId=${H1}`,
      );
      expect(res.status, asignacion.rolNombre).toBe(200);
    }
  });

  it('PACIENTE y MEDICO quedan fuera: tienen sus propias vistas', async () => {
    const rechazados: RolAsignado[] = [
      rol('PACIENTE', null),
      rol('MEDICO', H1),
    ];
    for (const asignacion of rechazados) {
      const res = await get(
        loteOpciones.recetasTodas,
        asignacion,
        `?hospitalId=${H1}`,
      );
      expect(res.status, asignacion.rolNombre).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });
});

describe('loteOpciones.admin (alta de lotes)', () => {
  it('FARMACEUTA, HOSPITAL_ADMIN y SUPER_ADMIN global pueden dar de alta', async () => {
    const permitidos: RolAsignado[] = [
      rol('FARMACEUTA', H1),
      rol('HOSPITAL_ADMIN', H1),
      rol('SUPER_ADMIN', null),
    ];
    for (const asignacion of permitidos) {
      const res = await get(loteOpciones.admin, asignacion);
      expect(res.status, asignacion.rolNombre).toBe(200);
    }
  });

  it('MEDICO y RECEPCIONISTA quedan 403', async () => {
    for (const nombre of ['MEDICO', 'RECEPCIONISTA']) {
      const res = await get(loteOpciones.admin, rol(nombre, H1));
      expect(res.status, nombre).toBe(403);
    }
  });
});

describe('loteOpciones.operacionFarmacia (operaciones y estados)', () => {
  it('FARMACEUTA opera; RECEPCIONISTA no', async () => {
    const ok = await get(loteOpciones.operacionFarmacia, rol('FARMACEUTA', H1));
    expect(ok.status).toBe(200);

    const no = await get(
      loteOpciones.operacionFarmacia,
      rol('RECEPCIONISTA', H1),
    );
    expect(no.status).toBe(403);
  });
});

describe('loteOpciones.receta (lectura de receta puntual)', () => {
  it('FARMACEUTA, AUDITOR y MEDICO leen recetas', async () => {
    for (const nombre of ['FARMACEUTA', 'AUDITOR', 'MEDICO']) {
      const res = await get(loteOpciones.receta, rol(nombre, H1));
      expect(res.status, nombre).toBe(200);
    }
  });
});

describe('farmacoOpciones.admin (alta de catalogo)', () => {
  it('FARMACEUTA, HOSPITAL_ADMIN y SUPER_ADMIN global pueden dar de alta', async () => {
    for (const asignacion of [
      rol('FARMACEUTA', H1),
      rol('HOSPITAL_ADMIN', H1),
      rol('SUPER_ADMIN', null),
    ]) {
      const res = await get(farmacoOpciones.admin, asignacion);
      expect(res.status, asignacion.rolNombre).toBe(200);
    }
  });

  it('MEDICO queda 403', async () => {
    const res = await get(farmacoOpciones.admin, rol('MEDICO', H1));
    expect(res.status).toBe(403);
  });
});

describe('farmacoOpciones.adminGlobal (edicion/baja de catalogo)', () => {
  it('solo SUPER_ADMIN global puede', async () => {
    const res = await get(
      farmacoOpciones.adminGlobal,
      rol('SUPER_ADMIN', null),
    );
    expect(res.status).toBe(200);
  });

  it('rechaza SUPER_ADMIN acotado a un hospital', async () => {
    const res = await get(farmacoOpciones.adminGlobal, rol('SUPER_ADMIN', H1));
    expect(res.status).toBe(403);
  });

  it('rechaza HOSPITAL_ADMIN y FARMACEUTA aunque sean globales', async () => {
    for (const nombre of ['HOSPITAL_ADMIN', 'FARMACEUTA']) {
      const res = await get(farmacoOpciones.adminGlobal, rol(nombre, null));
      expect(res.status, nombre).toBe(403);
      const acotado = await get(farmacoOpciones.adminGlobal, rol(nombre, H1));
      expect(acotado.status, `${nombre} acotado`).toBe(403);
    }
  });
});
