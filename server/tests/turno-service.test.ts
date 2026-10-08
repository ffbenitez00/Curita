import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type {
  EstadoTurnoActual,
  TurnoRepository,
} from '../src/modules/turno/turno.repository.js';
import { createTurnoService } from '../src/modules/turno/turno.service.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';

function buildRepository(
  overrides: Partial<TurnoRepository> = {},
): TurnoRepository {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: 't1', superpuesto: false }),
    registrarEstado: vi.fn().mockResolvedValue(estado('en_espera', 2)),
    obtenerEstadoActual: vi.fn().mockResolvedValue(estado('disponible', 1)),
    obtenerEstado: vi.fn().mockResolvedValue(undefined),
    obtenerTurno: vi.fn().mockResolvedValue({ id: 't1', idHospital: HOSPITAL }),
    registrarVisita: vi.fn().mockResolvedValue({ id: 'v1' }),
    listarConsultorios: vi.fn().mockResolvedValue([]),
    crearConsultorio: vi.fn().mockResolvedValue({ id: 'c1' }),
    ...overrides,
  };
}

function buildService(repository = buildRepository()) {
  return { service: createTurnoService({ repository }), repository };
}

function actor(overrides: Partial<ActorHospital> = {}): ActorHospital {
  return {
    usuarioId: 'u1',
    idPersona: 'p9',
    roles: ['MEDICO'],
    rolesGlobal: [],
    idHospitalActivo: HOSPITAL,
    ...overrides,
  };
}

function estado(
  valor: EstadoTurnoActual['estado'],
  numero: number,
  extra: Partial<EstadoTurnoActual> = {},
): EstadoTurnoActual {
  return {
    numero,
    estado: valor,
    idUsuario: 'u1',
    idPaciente: null,
    idConsultorio: null,
    fecha: new Date('2026-01-01T00:00:00Z'),
    ...extra,
  };
}

const CUERPO_TURNO = {
  hospitalId: HOSPITAL,
  idPersona: 'med1',
  idEspecialidad: 'e1',
  fecha: '2026-03-10',
  horaInicio: '09:00',
  horaFin: '10:00',
};

/** Error de Postgres envuelto en dos niveles de `cause`, como lo reporta `pg`. */
function errorDe(codigo: string, constraint: string): Error {
  const interno = new Error(constraint) as Error & {
    code: string;
    constraint: string;
  };
  interno.code = codigo;
  interno.constraint = constraint;
  return new Error('fallo', { cause: new Error('-/-', { cause: interno }) });
}

describe('createTurnoService.listar', () => {
  it('traduce la paginacion y usa el hospital del actor', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor(),
      {
        hospitalId: 'otro',
        fecha: '2026-03-10',
        pagina: 3,
        porPagina: 10,
      },
      ['turnos.ver', 'turnos.ver_todos'],
    );

    expect(repository.listar).toHaveBeenCalledWith({
      // El hospital viene del actor, no del query: el middleware ya lo valido.
      idHospital: HOSPITAL,
      fecha: '2026-03-10',
      idPersona: undefined,
      idEspecialidad: undefined,
      limit: 10,
      offset: 20,
    });
  });

  it('sin hospital en el actor devuelve 403', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listar(
        actor({ idHospitalActivo: null }),
        {
          hospitalId: HOSPITAL,
          fecha: '2026-03-10',
          pagina: 1,
          porPagina: 50,
        },
        ['turnos.ver', 'turnos.ver_todos'],
      ),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });

    expect(repository.listar).not.toHaveBeenCalled();
  });

  it('con solo turnos.ver acota el listado a las filas propias del actor', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor({ idPersona: 'persona-a' }),
      { hospitalId: HOSPITAL, fecha: '2026-03-10', pagina: 1, porPagina: 50 },
      ['turnos.ver'],
    );

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idPropietario: 'persona-a' }),
    );
  });

  it('dos actores con turnos.ver acotan a su propia persona', async () => {
    const primero = buildService();
    const segundo = buildService();

    await primero.service.listar(
      actor({ idPersona: 'persona-a' }),
      { hospitalId: HOSPITAL, fecha: '2026-03-10', pagina: 1, porPagina: 50 },
      ['turnos.ver'],
    );
    await segundo.service.listar(
      actor({ idPersona: 'persona-b' }),
      { hospitalId: HOSPITAL, fecha: '2026-03-10', pagina: 1, porPagina: 50 },
      ['turnos.ver'],
    );

    expect(primero.repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idPropietario: 'persona-a' }),
    );
    expect(segundo.repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idPropietario: 'persona-b' }),
    );
  });

  it('con turnos.ver pero sin persona no hay fila propia: devuelve vacio', async () => {
    const { service, repository } = buildService();

    const resultado = await service.listar(
      actor({ idPersona: null }),
      { hospitalId: HOSPITAL, fecha: '2026-03-10', pagina: 1, porPagina: 50 },
      ['turnos.ver'],
    );

    expect(resultado).toEqual({ filas: [], total: 0 });
    expect(repository.listar).not.toHaveBeenCalled();
  });
});

describe('createTurnoService.crear', () => {
  it('crea el turno y devuelve el id', async () => {
    const { service, repository } = buildService();

    await expect(service.crear(actor(), CUERPO_TURNO)).resolves.toEqual({
      id: 't1',
    });
    expect(repository.crear).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      idPersona: 'med1',
      idEspecialidad: 'e1',
      fecha: '2026-03-10',
      horaInicio: '09:00',
      horaFin: '10:00',
    });
  });

  it('un turno superpuesto devuelve 409', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi.fn().mockResolvedValue({ id: null, superpuesto: true }),
      }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 409,
      code: 'TURNO_SUPERPUESTO',
    });
  });

  it('traduce una persona que no es medico a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'turno_id_persona_medico_id_persona_fk'),
          ),
      }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 400,
      code: 'MEDICO_INVALIDO',
    });
  });

  it('traduce una especialidad inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'turno_id_especialidad_especialidad_id_fk'),
          ),
      }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 400,
      code: 'ESPECIALIDAD_INVALIDA',
    });
  });

  it('traduce el check de horas a 400', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockRejectedValue(errorDe('23514', 'turno_horas_coherentes_check')),
      }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 400,
      code: 'HORAS_INCOHERENTES',
    });
  });
});

describe('createTurnoService.registrarEstado', () => {
  const base = {
    idTurno: 't1',
    hospitalId: HOSPITAL,
    estado: 'en_revision' as const,
  };

  it('deja avanzar de disponible a solicitado', async () => {
    const { service, repository } = buildService();

    const resultado = await service.registrarEstado(actor(), {
      ...base,
      estado: 'solicitado',
      idPaciente: 'p1',
    });

    expect(resultado.numero).toBe(2);
    expect(repository.registrarEstado).toHaveBeenCalledWith({
      idTurno: 't1',
      idUsuario: 'u1',
      idPaciente: 'p1',
      idConsultorio: null,
      estado: 'solicitado',
    });
  });

  it('rechaza disponible -> en_atencion directo', async () => {
    const { service, repository } = buildService();

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'en_atencion' }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('rechaza volver de en_espera a solicitado', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(estado('en_espera', 3)),
      }),
    );

    await expect(
      service.registrarEstado(actor(), {
        ...base,
        estado: 'solicitado',
        idPaciente: 'p1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });
  });

  it('en_atencion -> atendido sin consultorio devuelve 400', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
      }),
    );

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'atendido' }),
    ).rejects.toMatchObject({ status: 400, code: 'CONSULTORIO_REQUERIDO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('en_atencion -> atendido con consultorio anda', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
      }),
    );

    await expect(
      service.registrarEstado(actor(), {
        ...base,
        estado: 'atendido',
        idConsultorio: 'c1',
      }),
    ).resolves.toMatchObject({ numero: 2 });
  });

  it('solicitado sin paciente devuelve 400', async () => {
    const { service } = buildService();

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'solicitado' }),
    ).rejects.toMatchObject({ status: 400, code: 'PACIENTE_REQUERIDO' });
  });

  it('no deja cambiar un turno de otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerTurno: vi
          .fn()
          .mockResolvedValue({ id: 't1', idHospital: 'otro-hospital' }),
      }),
    );

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'cancelado' }),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_NO_PERMITIDO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('devuelve 404 si el turno no existe', async () => {
    const { service } = buildService(
      buildRepository({ obtenerTurno: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'cancelado' }),
    ).rejects.toMatchObject({ status: 404, code: 'TURNO_NO_ENCONTRADO' });
  });

  it('conserva el paciente del estado vigente si el body no lo manda', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('solicitado', 2, { idPaciente: 'p7' })),
      }),
    );

    await service.registrarEstado(actor(), { ...base, estado: 'en_espera' });

    expect(repository.registrarEstado).toHaveBeenCalledWith(
      expect.objectContaining({ idPaciente: 'p7' }),
    );
  });

  it('traduce un consultorio inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
        registrarEstado: vi
          .fn()
          .mockRejectedValue(
            errorDe('23503', 'estado_turno_id_consultorio_consultorio_id_fk'),
          ),
      }),
    );

    await expect(
      service.registrarEstado(actor(), {
        ...base,
        estado: 'atendido',
        idConsultorio: 'fantasma',
      }),
    ).rejects.toMatchObject({ status: 400, code: 'CONSULTORIO_INVALIDO' });
  });
});

describe('createTurnoService.registrarVisita', () => {
  const base = {
    idTurno: 't1',
    hospitalId: HOSPITAL,
    idPaciente: 'p1',
    numeroEstadoTurno: 5,
  };

  it('registra la visita sobre un estado atendido', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstado: vi
          .fn()
          .mockResolvedValue(estado('atendido', 5, { idPaciente: 'p1' })),
      }),
    );

    await expect(
      service.registrarVisita(actor(), { ...base, observacion: 'ok' }),
    ).resolves.toEqual({ id: 'v1' });

    expect(repository.registrarVisita).toHaveBeenCalledWith({
      idPaciente: 'p1',
      idTurno: 't1',
      numeroEstadoTurno: 5,
      observacion: 'ok',
      diagnostico: null,
    });
  });

  it('un estado que no es atendido devuelve 409', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstado: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4, { idPaciente: 'p1' })),
      }),
    );

    await expect(service.registrarVisita(actor(), base)).rejects.toMatchObject({
      status: 409,
      code: 'VISITA_NO_ATENDIDA',
    });

    expect(repository.registrarVisita).not.toHaveBeenCalled();
  });

  it('un idPaciente distinto al del estado devuelve 409', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstado: vi
          .fn()
          .mockResolvedValue(estado('atendido', 5, { idPaciente: 'otro' })),
      }),
    );

    await expect(
      service.registrarVisita(actor(), { ...base, idPaciente: 'p1' }),
    ).rejects.toMatchObject({ status: 409, code: 'PACIENTE_NO_COINCIDE' });

    expect(repository.registrarVisita).not.toHaveBeenCalled();
  });

  it('un numero de estado inexistente devuelve 409', async () => {
    const { service } = buildService(
      buildRepository({ obtenerEstado: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.registrarVisita(actor(), { ...base, numeroEstadoTurno: 99 }),
    ).rejects.toMatchObject({ status: 409, code: 'ESTADO_TURNO_INVALIDO' });
  });

  it('no deja registrar sobre un turno de otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerTurno: vi
          .fn()
          .mockResolvedValue({ id: 't1', idHospital: 'otro-hospital' }),
      }),
    );

    await expect(service.registrarVisita(actor(), base)).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_NO_PERMITIDO',
    });

    expect(repository.registrarVisita).not.toHaveBeenCalled();
  });

  it('traduce la FK del estado a 409', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerEstado: vi
          .fn()
          .mockResolvedValue(estado('atendido', 5, { idPaciente: 'p1' })),
        registrarVisita: vi
          .fn()
          .mockRejectedValue(errorDe('23503', 'visita_estado_turno_fk')),
      }),
    );

    await expect(service.registrarVisita(actor(), base)).rejects.toMatchObject({
      status: 409,
      code: 'ESTADO_TURNO_INVALIDO',
    });
  });
});

describe('createTurnoService.consultorios', () => {
  it('lista los consultorios del hospital del actor', async () => {
    const consultorios = [{ id: 'c1', numero: 1, idHospital: HOSPITAL }];
    const { service, repository } = buildService(
      buildRepository({
        listarConsultorios: vi.fn().mockResolvedValue(consultorios),
      }),
    );

    await expect(service.listarConsultorios(actor())).resolves.toEqual(
      consultorios,
    );
    expect(repository.listarConsultorios).toHaveBeenCalledWith(HOSPITAL);
  });

  it('crea el consultorio en el hospital del actor', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearConsultorio(actor(), { hospitalId: HOSPITAL, numero: 3 }),
    ).resolves.toEqual({ id: 'c1' });

    expect(repository.crearConsultorio).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      numero: 3,
    });
  });

  it('un numero repetido en el mismo hospital devuelve 409', async () => {
    const { service } = buildService(
      buildRepository({
        crearConsultorio: vi
          .fn()
          .mockRejectedValue(
            errorDe('23505', 'consultorio_hospital_numero_activo_idx'),
          ),
      }),
    );

    await expect(
      service.crearConsultorio(actor(), { hospitalId: HOSPITAL, numero: 3 }),
    ).rejects.toMatchObject({ status: 409, code: 'CONSULTORIO_DUPLICADO' });
  });
});
