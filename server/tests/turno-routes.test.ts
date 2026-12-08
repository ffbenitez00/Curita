import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { RequirePermiso } from '../src/middleware/authorize.js';
import {
  ROLES_TURNO_ADMIN,
  ROLES_TURNO_ESTADO,
  ROLES_TURNO_LECTURA,
  ROLES_TURNO_VISITA,
} from '../src/modules/turno/turno.dependencies.js';
import type { TurnoService } from '../src/modules/turno/turno.service.js';
import { requirePermisoCon } from './helpers/requirePermiso.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const UUID = '22222222-2222-4222-8222-222222222222';

function buildService(overrides: Partial<TurnoService> = {}): TurnoService {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    listarSalaEspera: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtener: vi.fn().mockResolvedValue({
      turno: {
        id: 't1',
        idHospital: HOSPITAL,
        idPersona: 'med1',
        idEspecialidad: 'e1',
        idConsultorio: 'c1',
        fecha: '2099-03-10',
        horaInicio: '09:00',
        horaFin: '10:00',
        medicoNombre: 'Ana',
        medicoApellido: 'Gómez',
        especialidadNombre: 'Clínica',
        consultorioNumero: 1,
      },
      estado: null,
    }),
    crear: vi.fn().mockResolvedValue({ id: 't1' }),
    crearTanda: vi.fn().mockResolvedValue({ creados: 2, omitidos: [] }),
    actualizarConsultorio: vi.fn().mockResolvedValue({ actualizado: true }),
    darDeBaja: vi.fn().mockResolvedValue({ dadosDeBaja: [UUID], omitidos: [] }),
    publicarTurnos: vi.fn().mockResolvedValue({
      publicados: [UUID],
      omitidos: [],
    }),
    marcarAusentes: vi.fn().mockResolvedValue({ actualizados: [UUID] }),
    registrarEstado: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'solicitado',
      idUsuario: 'u1',
      idPaciente: null,
      fecha: new Date('2026-03-01T00:00:00.000Z'),
    }),
    registrarVisita: vi.fn().mockResolvedValue({ id: 'v1' }),
    asignarManual: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'solicitado',
      idUsuario: 'u1',
      idPaciente: 'p1',
      fecha: new Date('2026-03-01T00:00:00.000Z'),
    }),
    solicitar: vi.fn().mockResolvedValue({
      numero: 2,
      estado: 'solicitado',
      idUsuario: null,
      idPaciente: 'p1',
      fecha: new Date('2026-03-01T00:00:00.000Z'),
    }),
    cancelarSolicitud: vi.fn().mockResolvedValue({
      numero: 3,
      estado: 'disponible',
      idUsuario: 'u1',
      idPaciente: null,
      fecha: new Date('2026-03-01T00:00:00.000Z'),
    }),
    listarVisitas: vi.fn().mockResolvedValue([]),
    listarConsultorios: vi.fn().mockResolvedValue([]),
    listarCatalogoTanda: vi
      .fn()
      .mockResolvedValue({ medicos: [], especialidades: [] }),
    crearConsultorio: vi.fn().mockResolvedValue({ id: 'c1' }),
    ...overrides,
  };
}

const pass = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next();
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

/** Escribe `res.locals.auth` como lo hace `authenticate` en produccion. */
const conAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: 'u1' };
  next();
};

/** El middleware real escribe el actor; estos middlewares hacen lo mismo. */
function enHospital(idHospital: string | null): express.RequestHandler {
  return (_req, res, next) => {
    res.locals.actor = {
      usuarioId: 'u1',
      idPersona: 'p9',
      roles: ['MEDICO'],
      idHospitalActivo: idHospital,
    };
    next();
  };
}

function app(
  service = buildService(),
  requireHospital: express.RequestHandler = enHospital(HOSPITAL),
  requireAdmin: express.RequestHandler = pass,
  authenticate: express.RequestHandler = pass,
  requireEstado: express.RequestHandler = enHospital(HOSPITAL),
  requireVisita: express.RequestHandler = enHospital(HOSPITAL),
  requirePermiso: RequirePermiso = () => pass,
) {
  return createApp({
    turnoService: service,
    authenticate,
    requirePermiso,
    turnoRequireHospital: requireHospital,
    turnoRequireAdmin: requireAdmin,
    turnoRequireEstado: requireEstado,
    turnoRequireVisita: requireVisita,
  });
}

const CUERPO = {
  hospitalId: HOSPITAL,
  idPersona: UUID,
  idEspecialidad: UUID,
  fecha: '2099-03-10',
  horaInicio: '09:00',
  horaFin: '10:00',
};

describe('GET /turnos', () => {
  it('responde 200 con pagina y porPagina por defecto', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas: [], total: 0 });
    expect(service.listar).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({
        fecha: '2026-03-10',
        pagina: 1,
        porPagina: 50,
      }),
      // `requirePermiso` de la base no escribe permisos: el controller pasa [].
      [],
    );
  });

  it('responde 400 con fecha de formato invalido', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/turnos?hospitalId=${HOSPITAL}&fecha=10-03-2026`,
    );

    expect(res.status).toBe(400);
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('responde 200 sin hospitalId: el portal agrega todos los hospitales', async () => {
    const service = buildService();
    const res = await request(app(service)).get('/turnos?fecha=2026-03-10');

    expect(res.status).toBe(200);
    expect(service.listar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ fecha: '2026-03-10' }),
      [],
    );
    const [, filtro] = vi.mocked(service.listar).mock.calls[0];
    expect(filtro.hospitalId).toBeUndefined();
  });

  it('responde 403 sin hospital asignado', async () => {
    const service = buildService();
    const res = await request(app(service, forbidden)).get(
      `/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`,
    );

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('responde 401 sin token', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, unauthorized),
    ).get(`/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`);

    expect(res.status).toBe(401);
  });
});

describe('GET /turnos/sala-espera', () => {
  it('responde 200 con los turnos propios del médico', async () => {
    const filas = [{ id: UUID, estado: 'en_espera' }];
    const service = buildService({
      listarSalaEspera: vi.fn().mockResolvedValue({ filas, total: 1 }),
    });
    const res = await request(app(service)).get(
      `/turnos/sala-espera?hospitalId=${HOSPITAL}&fecha=2026-03-10`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ filas, total: 1 });
    expect(service.listarSalaEspera).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      { hospitalId: HOSPITAL, fecha: '2026-03-10' },
    );
  });

  it('responde 400 sin hospitalId', async () => {
    const res = await request(app()).get('/turnos/sala-espera');

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos', () => {
  it('responde 201 con el id del turno', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/turnos').send(CUERPO);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 't1' });
    expect(service.crear).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ horaInicio: '09:00', horaFin: '10:00' }),
    );
  });

  it('responde 400 si horaFin es anterior a horaInicio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos')
      .send({ ...CUERPO, horaFin: '08:00' });

    expect(res.status).toBe(400);
    expect(service.crear).not.toHaveBeenCalled();
  });

  it('responde 400 si las horas son iguales', async () => {
    const res = await request(app())
      .post('/turnos')
      .send({ ...CUERPO, horaFin: '09:00' });

    expect(res.status).toBe(400);
  });

  it('responde 400 con hora de formato invalido', async () => {
    const res = await request(app())
      .post('/turnos')
      .send({ ...CUERPO, horaInicio: '9am' });

    expect(res.status).toBe(400);
  });

  it('responde 400 si falta hospitalId', async () => {
    const sinHospital: Record<string, unknown> = { ...CUERPO };
    delete sinHospital.hospitalId;

    const res = await request(app()).post('/turnos').send(sinHospital);

    expect(res.status).toBe(400);
  });
});

describe('GET /turnos/:id', () => {
  it('responde 200 con el detalle y el estado vigente', async () => {
    const service = buildService();
    const res = await request(app(service)).get(
      `/turnos/${UUID}?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(res.body.turno.id).toBe('t1');
    expect(service.obtener).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      UUID,
      [],
    );
  });

  it('responde 400 si el id no es uuid', async () => {
    const res = await request(app()).get(
      `/turnos/no-es-uuid?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(400);
  });

  it('responde 200 sin hospitalId: el detalle resuelve el alcance por fila', async () => {
    const service = buildService();
    const res = await request(app(service)).get(`/turnos/${UUID}`);

    expect(res.status).toBe(200);
    expect(service.obtener).toHaveBeenCalledWith(expect.anything(), UUID, []);
  });
});

describe('POST /turnos/tandas', () => {
  const TANDA = {
    hospitalId: HOSPITAL,
    idPersona: UUID,
    idEspecialidad: UUID,
    dias: {
      desde: '2099-03-02',
      hasta: '2099-03-08',
      diasSemana: [1, 3, 5],
    },
    franja: { horaInicio: '09:00', horaFin: '12:00' },
    cantidadTurnos: 3,
  };

  it('responde 201 con creados y omitidos', async () => {
    const service = buildService();
    const res = await request(app(service)).post('/turnos/tandas').send(TANDA);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ creados: 2, omitidos: [] });
    expect(service.crearTanda).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ cantidadTurnos: 3 }),
    );
  });

  it('responde 400 si la franja no es divisible', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos/tandas')
      .send({
        ...TANDA,
        franja: { horaInicio: '09:00', horaFin: '10:00' },
        cantidadTurnos: 7,
      });

    expect(res.status).toBe(400);
    expect(service.crearTanda).not.toHaveBeenCalled();
  });

  it('responde 400 si el rango de dias esta invertido', async () => {
    const res = await request(app())
      .post('/turnos/tandas')
      .send({
        ...TANDA,
        dias: { ...TANDA.dias, desde: '2099-03-08', hasta: '2099-03-02' },
      });

    expect(res.status).toBe(400);
  });
});

describe('PATCH /turnos/:id/consultorio', () => {
  it('responde 200 al reasignar el consultorio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/turnos/${UUID}/consultorio`)
      .send({ hospitalId: HOSPITAL, idConsultorio: UUID });

    expect(res.status).toBe(200);
    expect(service.actualizarConsultorio).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ idTurno: UUID, idConsultorio: UUID }),
    );
  });

  it('acepta null para desasignar el consultorio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .patch(`/turnos/${UUID}/consultorio`)
      .send({ hospitalId: HOSPITAL, idConsultorio: null });

    expect(res.status).toBe(200);
  });

  it('responde 400 con un consultorio que no es uuid', async () => {
    const res = await request(app())
      .patch(`/turnos/${UUID}/consultorio`)
      .send({ hospitalId: HOSPITAL, idConsultorio: 'c1' });

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos/bajas', () => {
  it('responde 200 con los dados de baja y los omitidos', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos/bajas')
      .send({ hospitalId: HOSPITAL, ids: [UUID] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ dadosDeBaja: [UUID], omitidos: [] });
    expect(service.darDeBaja).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ ids: [UUID] }),
    );
  });

  it('responde 400 sin ids', async () => {
    const res = await request(app())
      .post('/turnos/bajas')
      .send({ hospitalId: HOSPITAL, ids: [] });

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos/publicar', () => {
  it('responde 200 con los publicados y los omitidos', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos/publicar')
      .send({ hospitalId: HOSPITAL, ids: [UUID] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ publicados: [UUID], omitidos: [] });
    expect(service.publicarTurnos).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ ids: [UUID] }),
    );
  });

  it('responde 400 sin ids', async () => {
    const res = await request(app())
      .post('/turnos/publicar')
      .send({ hospitalId: HOSPITAL, ids: [] });

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos/ausentes', () => {
  it('responde 200 con los turnos marcados como ausentes', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos/ausentes')
      .send({ hospitalId: HOSPITAL, fecha: '2026-03-10' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ actualizados: [UUID] });
    expect(service.marcarAusentes).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      { hospitalId: HOSPITAL, fecha: '2026-03-10' },
    );
  });

  it('responde 400 sin fecha', async () => {
    const res = await request(app())
      .post('/turnos/ausentes')
      .send({ hospitalId: HOSPITAL });

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos/:id/estados', () => {
  it('responde 201 con el estado registrado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });

    expect(res.status).toBe(201);
    expect(service.registrarEstado).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({
        idTurno: UUID,
        estado: 'en_espera',
      }),
    );
  });

  it('reenvía el reporte clínico al finalizar', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/turnos/${UUID}/estados`)
      .send({
        hospitalId: HOSPITAL,
        estado: 'atendido',
        diagnostico: 'Control',
        observacion: 'Sin novedades',
      });

    expect(res.status).toBe(201);
    expect(service.registrarEstado).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        idTurno: UUID,
        estado: 'atendido',
        diagnostico: 'Control',
        observacion: 'Sin novedades',
      }),
    );
  });

  it('responde 400 con estado desconocido', async () => {
    const res = await request(app())
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'inventado' });

    expect(res.status).toBe(400);
  });

  it('responde 400 con id que no es uuid', async () => {
    const res = await request(app())
      .post('/turnos/no-es-uuid/estados')
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });

    expect(res.status).toBe(400);
  });

  // La lista de roles de esta ruta no incluye PACIENTE: un paciente asignado al
  // hospital no puede avanzar el turno de nadie por la maquina de estados.
  it('rechaza a un PACIENTE con 403 aunque tenga el hospital asignado', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, pass, forbidden),
    )
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });

    expect(res.status).toBe(403);
    expect(service.registrarEstado).not.toHaveBeenCalled();
  });

  it('no consulta al servicio si el rol no alcanza', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, pass, forbidden),
    )
      .post(`/turnos/${UUID}/estados`)
      .send({ hospitalId: HOSPITAL, estado: 'solicitado', idPaciente: UUID });

    expect(res.status).toBe(403);
    expect(service.registrarEstado).not.toHaveBeenCalled();
  });
});

describe('POST /turnos/:id/visitas', () => {
  it('responde 201 con el id de la visita', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/turnos/${UUID}/visitas`)
      .send({
        hospitalId: HOSPITAL,
        idPaciente: UUID,
        numeroEstadoTurno: 5,
        observacion: 'Control',
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'v1' });
    expect(service.registrarVisita).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ idTurno: UUID, numeroEstadoTurno: 5 }),
    );
  });

  it('responde 400 con numeroEstadoTurno cero', async () => {
    const res = await request(app())
      .post(`/turnos/${UUID}/visitas`)
      .send({ hospitalId: HOSPITAL, idPaciente: UUID, numeroEstadoTurno: 0 });

    expect(res.status).toBe(400);
  });

  // Una `visita` lleva diagnostico: escribirla es una accion clinica, no algo que
  // un PACIENTE pueda hacer sobre su propio turno.
  it('rechaza a un PACIENTE con 403', async () => {
    const service = buildService();
    const res = await request(
      app(service, enHospital(HOSPITAL), pass, pass, pass, forbidden),
    )
      .post(`/turnos/${UUID}/visitas`)
      .send({ hospitalId: HOSPITAL, idPaciente: UUID, numeroEstadoTurno: 5 });

    expect(res.status).toBe(403);
    expect(service.registrarVisita).not.toHaveBeenCalled();
  });
});

describe('POST /turnos/manual', () => {
  it('responde 201 con el estado solicitado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/turnos/manual')
      .send({ hospitalId: HOSPITAL, idTurno: UUID, idPaciente: UUID });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'solicitado' });
    expect(service.asignarManual).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      { hospitalId: HOSPITAL, idTurno: UUID, idPaciente: UUID },
    );
  });

  it('responde 400 sin idPaciente', async () => {
    const res = await request(app())
      .post('/turnos/manual')
      .send({ hospitalId: HOSPITAL, idTurno: UUID });

    expect(res.status).toBe(400);
  });
});

describe('POST /turnos/:id/solicitar', () => {
  it('responde 201 con el estado solicitado', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post(`/turnos/${UUID}/solicitar`)
      .send({ hospitalId: HOSPITAL, idPaciente: UUID });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'solicitado' });
    expect(service.solicitar).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      { idTurno: UUID, hospitalId: HOSPITAL, idPaciente: UUID },
    );
  });

  it('responde 400 con id que no es uuid', async () => {
    const res = await request(app())
      .post('/turnos/no-uuid/solicitar')
      .send({ hospitalId: HOSPITAL, idPaciente: UUID });

    expect(res.status).toBe(400);
  });
});

describe('GET /visitas', () => {
  it('responde 200 con el historico', async () => {
    const visitas = [{ id: 'v1', idPaciente: UUID, idTurno: UUID }];
    const service = buildService({
      listarVisitas: vi.fn().mockResolvedValue(visitas),
    });

    const res = await request(app(service)).get(`/visitas?idPaciente=${UUID}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(visitas);
    expect(service.listarVisitas).toHaveBeenCalledWith(
      expect.objectContaining({ idPaciente: UUID, limite: 100 }),
    );
  });

  it('responde 400 sin paciente ni turno', async () => {
    const res = await request(app()).get('/visitas');

    expect(res.status).toBe(400);
  });
});

// Los tests de arriba inyectan el middleware, asi que prueban el cableado pero no
// la lista de roles real. Estos pinan los valores que la app usa en produccion.
describe('listas de roles de turno', () => {
  it('la lectura incluye PACIENTE, que consulta sus propios turnos', () => {
    expect(ROLES_TURNO_LECTURA).toContain('PACIENTE');
  });

  it('mover el estado de un turno excluye a PACIENTE', () => {
    expect(ROLES_TURNO_ESTADO).not.toContain('PACIENTE');
  });

  it('registrar una visita excluye a PACIENTE', () => {
    expect(ROLES_TURNO_VISITA).not.toContain('PACIENTE');
  });

  it('cualquier escritura incluye a SUPER_ADMIN y HOSPITAL_ADMIN', () => {
    for (const roles of [ROLES_TURNO_ESTADO, ROLES_TURNO_VISITA]) {
      expect(roles).toContain('SUPER_ADMIN');
      expect(roles).toContain('HOSPITAL_ADMIN');
    }
  });

  it('la recepcionista puede pedir un turno pero no registrar la visita', () => {
    expect(ROLES_TURNO_ESTADO).toContain('RECEPCIONISTA');
    expect(ROLES_TURNO_VISITA).not.toContain('RECEPCIONISTA');
  });

  it('solo HOSPITAL_ADMIN y SUPER_ADMIN dan de alta consultorios', () => {
    expect([...ROLES_TURNO_ADMIN].sort()).toEqual([
      'HOSPITAL_ADMIN',
      'SUPER_ADMIN',
    ]);
  });
});

describe('/consultorios', () => {
  it('GET responde 200 con la lista', async () => {
    const consultorios = [{ id: 'c1', numero: 1, idHospital: HOSPITAL }];
    const service = buildService({
      listarConsultorios: vi.fn().mockResolvedValue(consultorios),
    });

    const res = await request(app(service)).get(
      `/consultorios?hospitalId=${HOSPITAL}`,
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual(consultorios);
    expect(service.listarConsultorios).toHaveBeenCalledWith(
      expect.objectContaining({ idHospitalActivo: HOSPITAL }),
    );
  });

  it('GET responde 400 sin hospitalId', async () => {
    const res = await request(app()).get('/consultorios');

    expect(res.status).toBe(400);
  });

  it('POST responde 201 con el id del consultorio', async () => {
    const service = buildService();
    const res = await request(app(service))
      .post('/consultorios')
      .send({ hospitalId: HOSPITAL, numero: 3 });

    expect(res.status).toBe(201);
    expect(service.crearConsultorio).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ['MEDICO'] }),
      expect.objectContaining({ numero: 3 }),
    );
  });

  it('POST responde 403 sin rol de administracion', async () => {
    const service = buildService();
    const res = await request(app(service, enHospital(HOSPITAL), forbidden))
      .post('/consultorios')
      .send({ hospitalId: HOSPITAL, numero: 3 });

    expect(res.status).toBe(403);
    expect(service.crearConsultorio).not.toHaveBeenCalled();
  });

  it('POST responde 400 con numero cero', async () => {
    const res = await request(app())
      .post('/consultorios')
      .send({ hospitalId: HOSPITAL, numero: 0 });

    expect(res.status).toBe(400);
  });
});

describe('permisos de turnos (createRequirePermiso)', () => {
  /**
   * `requirePermisoCon` monta el middleware real con repos fakes: quitar un
   * permiso de la lista simula el rol del actor sin esa fila en `permiso_rol`.
   * El gate de rol (`enHospital`) pasa en todos los casos: si igual hay 403,
   * mando el permiso y no el rol.
   */
  function appConPermisos(permisos: string[], service = buildService()) {
    return createApp({
      turnoService: service,
      authenticate: conAuth,
      requirePermiso: requirePermisoCon(permisos),
      turnoRequireHospital: enHospital(HOSPITAL),
      turnoRequireAdmin: pass,
      turnoRequireEstado: enHospital(HOSPITAL),
      turnoRequireVisita: enHospital(HOSPITAL),
    });
  }

  it('GET /turnos responde 200 con turnos.ver', async () => {
    const service = buildService();
    const res = await request(appConPermisos(['turnos.ver'], service))
      .get(`/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(200);
    // El permiso resuelto por `createRequirePermiso` llega al service: sin
    // `turnos.ver_todos` ahi es donde se acota el listado a filas propias.
    expect(service.listar).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      ['turnos.ver'],
    );
  });

  it('GET /turnos responde 403 sin turnos.ver (rol pasa, permiso falta)', async () => {
    const service = buildService();
    const res = await request(appConPermisos([], service))
      .get(`/turnos?hospitalId=${HOSPITAL}&fecha=2026-03-10`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(service.listar).not.toHaveBeenCalled();
  });

  it('GET /turnos/sala-espera exige turnos.atender', async () => {
    const ok = await request(appConPermisos(['turnos.atender']))
      .get(`/turnos/sala-espera?hospitalId=${HOSPITAL}`)
      .set('X-Rol-Activo', 'rol-r1:h1');
    expect(ok.status).toBe(200);

    const sinPermiso = await request(appConPermisos(['turnos.ver']))
      .get(`/turnos/sala-espera?hospitalId=${HOSPITAL}`)
      .set('X-Rol-Activo', 'rol-r1:h1');
    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /estados a en_espera exige turnos.recepcionar', async () => {
    const ok = await request(appConPermisos(['turnos.recepcionar']))
      .post(`/turnos/${UUID}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });
    expect(ok.status).toBe(201);

    const sinPermiso = await request(appConPermisos(['turnos.atender']))
      .post(`/turnos/${UUID}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'en_espera' });
    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /estados a cancelado exige turnos.cancelar', async () => {
    const res = await request(appConPermisos(['turnos.atender']))
      .post(`/turnos/${UUID}/estados`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, estado: 'cancelado' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /turnos/ausentes exige turnos.recepcionar', async () => {
    const ok = await request(appConPermisos(['turnos.recepcionar']))
      .post('/turnos/ausentes')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, fecha: '2026-03-10' });
    expect(ok.status).toBe(200);

    const sinPermiso = await request(appConPermisos(['turnos.cancelar']))
      .post('/turnos/ausentes')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, fecha: '2026-03-10' });
    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /turnos/manual exige turnos.asignar', async () => {
    const ok = await request(appConPermisos(['turnos.asignar']))
      .post('/turnos/manual')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, idTurno: UUID, idPaciente: UUID });
    expect(ok.status).toBe(201);

    const sinPermiso = await request(appConPermisos(['turnos.ver']))
      .post('/turnos/manual')
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, idTurno: UUID, idPaciente: UUID });
    expect(sinPermiso.status).toBe(403);
    expect(sinPermiso.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /turnos/:id/solicitar exige turnos.solicitar', async () => {
    const res = await request(appConPermisos(['turnos.ver']))
      .post(`/turnos/${UUID}/solicitar`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL, idPaciente: UUID });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /turnos/:id/cancelar responde 201 con turnos.cancelar', async () => {
    const service = buildService();
    const res = await request(appConPermisos(['turnos.cancelar'], service))
      .post(`/turnos/${UUID}/cancelar`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL });

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('disponible');
    expect(service.cancelarSolicitud).toHaveBeenCalledWith(expect.anything(), {
      idTurno: UUID,
    });
  });

  it('POST /turnos/:id/cancelar exige turnos.cancelar', async () => {
    const res = await request(appConPermisos(['turnos.solicitar']))
      .post(`/turnos/${UUID}/cancelar`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({ hospitalId: HOSPITAL });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });

  it('POST /turnos/:id/cancelar 400 sin hospitalId', async () => {
    const res = await request(appConPermisos(['turnos.cancelar']))
      .post(`/turnos/${UUID}/cancelar`)
      .set('X-Rol-Activo', 'rol-r1:h1')
      .send({});

    expect(res.status).toBe(400);
  });

  it('GET /visitas exige atenciones.ver', async () => {
    const res = await request(appConPermisos(['turnos.ver']))
      .get(`/visitas?idPaciente=${UUID}`)
      .set('X-Rol-Activo', 'rol-r1:h1');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PERMISO_INSUFICIENTE');
  });
});
