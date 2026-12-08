import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type {
  EstadoTurnoActual,
  TurnoDetalle,
  TurnoListado,
  TurnoRepository,
} from '../src/modules/turno/turno.repository.js';
import { createTurnoService } from '../src/modules/turno/turno.service.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const CONSULTORIO = '33333333-3333-4333-8333-333333333333';

const TURNO_DETALLE: TurnoDetalle = {
  id: 't1',
  idHospital: HOSPITAL,
  hospitalNombre: 'Hospital Central',
  hospitalLogoUrl: null,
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
};

function buildRepository(
  overrides: Partial<TurnoRepository> = {},
): TurnoRepository {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    crear: vi.fn().mockResolvedValue({ id: 't1', conflicto: null }),
    crearTanda: vi.fn().mockResolvedValue({ creados: 0, omitidos: [] }),
    actualizarConsultorio: vi.fn().mockResolvedValue({ actualizado: true }),
    darDeBaja: vi.fn().mockResolvedValue({ dadosDeBaja: [], omitidos: [] }),
    publicarTurnos: vi.fn().mockResolvedValue({ publicados: [], omitidos: [] }),
    listarSolicitadosDelDia: vi.fn().mockResolvedValue([]),
    marcarAusentes: vi.fn().mockResolvedValue([]),
    registrarEstado: vi.fn().mockResolvedValue(estado('en_espera', 2)),
    obtenerEstadoActual: vi.fn().mockResolvedValue(estado('disponible', 1)),
    obtenerEstado: vi.fn().mockResolvedValue(undefined),
    obtenerTurno: vi.fn().mockResolvedValue(TURNO_DETALLE),
    medicoHabilitado: vi.fn().mockResolvedValue(true),
    consultorioPerteneceA: vi.fn().mockResolvedValue(true),
    registrarVisita: vi.fn().mockResolvedValue({ id: 'v1' }),
    existeVisita: vi.fn().mockResolvedValue(false),
    finalizarAtencion: vi
      .fn()
      .mockResolvedValue({ finalizado: true, estado: estado('atendido', 5) }),
    asignarTurno: vi.fn().mockResolvedValue({
      asignado: true,
      estado: estado('solicitado', 2, { idPaciente: 'p1' }),
    }),
    pacienteExiste: vi.fn().mockResolvedValue(true),
    obtenerMinutosTolerancia: vi.fn().mockResolvedValue(0),
    listarVisitas: vi.fn().mockResolvedValue([]),
    listarConsultorios: vi.fn().mockResolvedValue([]),
    listarCatalogoTanda: vi
      .fn()
      .mockResolvedValue({ medicos: [], especialidades: [] }),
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
    fecha: new Date('2026-01-01T00:00:00Z'),
    ...extra,
  };
}

function turnoDeSala(
  id: string,
  estado: TurnoListado['estado'],
  horaInicio: string,
): TurnoListado {
  return {
    ...TURNO_DETALLE,
    id,
    estado,
    idPaciente: 'p1',
    horaInicio,
    horaFin: horaInicio,
    minutosTolerancia: 0,
    pacienteNombre: 'Ana',
    pacienteApellido: 'Pérez',
    pacienteNumeroDocumento: 30123456,
  };
}

const CUERPO_TURNO = {
  hospitalId: HOSPITAL,
  idPersona: 'med1',
  idEspecialidad: 'e1',
  fecha: '2099-03-10',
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
  it('traduce la paginacion, la fecha y usa el hospital del actor', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor(),
      {
        hospitalId: 'otro',
        fecha: '2099-03-10',
        pagina: 3,
        porPagina: 10,
      },
      ['turnos.ver', 'turnos.ver_todos'],
    );

    expect(repository.listar).toHaveBeenCalledWith({
      // El hospital viene del actor, no del query: el middleware ya lo valido.
      idHospital: HOSPITAL,
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-10',
      idPersona: undefined,
      idEspecialidad: undefined,
      idConsultorio: undefined,
      estado: undefined,
      numeroDocumento: undefined,
      limit: 10,
      offset: 20,
    });
  });

  it('acepta un rango de fechas explicito y filtros', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor(),
      {
        hospitalId: HOSPITAL,
        fechaDesde: '2099-03-01',
        fechaHasta: '2099-03-31',
        idConsultorio: CONSULTORIO,
        estado: 'solicitado',
        pagina: 1,
        porPagina: 50,
      },
      ['turnos.ver', 'turnos.ver_todos'],
    );

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        fechaDesde: '2099-03-01',
        fechaHasta: '2099-03-31',
        idConsultorio: CONSULTORIO,
        estado: 'solicitado',
      }),
    );
  });

  it('sin hospital en el actor devuelve 403', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listar(
        actor({ idHospitalActivo: null }),
        {
          hospitalId: HOSPITAL,
          fecha: '2099-03-10',
          pagina: 1,
          porPagina: 50,
        },
        ['turnos.ver', 'turnos.ver_todos'],
      ),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_SIN_ASIGNAR' });

    expect(repository.listar).not.toHaveBeenCalled();
  });

  it('el PACIENTE global lista turnos disponibles de todos los hospitales', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor({
        idHospitalActivo: null,
        idPersona: 'paciente-1',
        roles: ['PACIENTE'],
        rolesGlobal: ['PACIENTE'],
      }),
      {
        fechaDesde: '2099-03-01',
        fechaHasta: '2099-03-31',
        estado: 'disponible',
        pagina: 1,
        porPagina: 100,
      },
      ['turnos.ver'],
    );

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        estado: 'disponible',
      }),
    );

    const [filtro] = vi.mocked(repository.listar).mock.calls[0] as [
      { idHospital?: string; idPropietario?: string },
    ];
    // Sin hospital y sin propietario: turnos libres de todos los hospitales.
    expect(filtro.idHospital).toBeUndefined();
    expect(filtro).not.toHaveProperty('idPropietario');
  });

  it('el PACIENTE global consulta sus propios turnos sin hospital', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor({
        idHospitalActivo: null,
        idPersona: 'paciente-1',
        roles: ['PACIENTE'],
        rolesGlobal: ['PACIENTE'],
      }),
      {
        fechaDesde: '2099-03-01',
        fechaHasta: '2099-03-31',
        pagina: 1,
        porPagina: 100,
      },
      ['turnos.ver'],
    );

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({
        idHospital: undefined,
        idPropietario: 'paciente-1',
      }),
    );
  });

  it('el SUPER_ADMIN global tambien puede listar sin hospital', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor({
        idHospitalActivo: null,
        roles: ['SUPER_ADMIN'],
        rolesGlobal: ['SUPER_ADMIN'],
      }),
      {
        fechaDesde: '2099-03-01',
        fechaHasta: '2099-03-31',
        pagina: 1,
        porPagina: 100,
      },
      ['turnos.ver', 'turnos.ver_todos'],
    );

    expect(repository.listar).toHaveBeenCalledWith(
      expect.objectContaining({ idHospital: undefined }),
    );
  });

  it('con solo turnos.ver acota el listado a las filas propias del actor', async () => {
    const { service, repository } = buildService();

    await service.listar(
      actor({ idPersona: 'persona-a' }),
      { hospitalId: HOSPITAL, fecha: '2099-03-10', pagina: 1, porPagina: 50 },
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
      { hospitalId: HOSPITAL, fecha: '2099-03-10', pagina: 1, porPagina: 50 },
      ['turnos.ver'],
    );
    await segundo.service.listar(
      actor({ idPersona: 'persona-b' }),
      { hospitalId: HOSPITAL, fecha: '2099-03-10', pagina: 1, porPagina: 50 },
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
      { hospitalId: HOSPITAL, fecha: '2099-03-10', pagina: 1, porPagina: 50 },
      ['turnos.ver'],
    );

    expect(resultado).toEqual({ filas: [], total: 0 });
    expect(repository.listar).not.toHaveBeenCalled();
  });
});

describe('createTurnoService.listarSalaEspera', () => {
  it('filtra por el médico y el hospital activo, y prioriza la atención en curso', async () => {
    const filas = [
      turnoDeSala('t3', 'en_espera', '10:00'),
      turnoDeSala('t1', 'en_espera', '09:00'),
      turnoDeSala('t2', 'en_atencion', '11:00'),
    ];
    const { service, repository } = buildService(
      buildRepository({
        listar: vi.fn().mockResolvedValue({ filas, total: filas.length }),
      }),
    );

    const resultado = await service.listarSalaEspera(
      actor({ idPersona: 'med1' }),
      { hospitalId: HOSPITAL, fecha: '2099-03-10' },
    );

    expect(repository.listar).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-10',
      idPersona: 'med1',
      estados: ['en_espera', 'en_atencion'],
      limit: 100,
      offset: 0,
    });
    expect(resultado.filas.map((fila) => fila.id)).toEqual(['t2', 't1', 't3']);
  });

  it('sin médico asociado a la persona devuelve 403', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarSalaEspera(actor({ idPersona: null }), {
        hospitalId: HOSPITAL,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'MEDICO_SIN_FICHA' });

    expect(repository.listar).not.toHaveBeenCalled();
  });
});

describe('createTurnoService.obtener', () => {
  it('devuelve el turno y su estado vigente', async () => {
    const { service } = buildService();

    await expect(
      service.obtener(actor(), 't1', ['turnos.ver', 'turnos.ver_todos']),
    ).resolves.toEqual({
      turno: TURNO_DETALLE,
      estado: expect.objectContaining({ estado: 'disponible' }),
    });
  });

  it('con solo turnos.ver deja ver el turno propio como medico', async () => {
    const { service } = buildService();

    await expect(
      service.obtener(actor({ idPersona: 'med1' }), 't1', ['turnos.ver']),
    ).resolves.toBeDefined();
  });

  it('con solo turnos.ver rechaza un turno ajeno', async () => {
    const { service } = buildService();

    await expect(
      service.obtener(actor({ idPersona: 'otro' }), 't1', ['turnos.ver']),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('no deja ver un turno de otro hospital', async () => {
    const { service } = buildService(
      buildRepository({
        obtenerTurno: vi
          .fn()
          .mockResolvedValue({ ...TURNO_DETALLE, idHospital: 'otro' }),
      }),
    );

    await expect(
      service.obtener(actor(), 't1', ['turnos.ver', 'turnos.ver_todos']),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_NO_PERMITIDO' });
  });

  it('devuelve 404 si el turno no existe', async () => {
    const { service } = buildService(
      buildRepository({ obtenerTurno: vi.fn().mockResolvedValue(undefined) }),
    );

    await expect(
      service.obtener(actor(), 't1', ['turnos.ver', 'turnos.ver_todos']),
    ).rejects.toMatchObject({ status: 404, code: 'TURNO_NO_ENCONTRADO' });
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
      idConsultorio: null,
      fecha: '2099-03-10',
      horaInicio: '09:00',
      horaFin: '10:00',
    });
  });

  it('rechaza programar en el pasado', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crear(actor(), { ...CUERPO_TURNO, fecha: '2020-01-01' }),
    ).rejects.toMatchObject({ status: 400, code: 'TURNO_EN_PASADO' });

    expect(repository.crear).not.toHaveBeenCalled();
  });

  it('rechaza un medico no habilitado en la especialidad', async () => {
    const { service, repository } = buildService(
      buildRepository({ medicoHabilitado: vi.fn().mockResolvedValue(false) }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 409,
      code: 'MEDICO_NO_HABILITADO',
    });

    expect(repository.crear).not.toHaveBeenCalled();
  });

  it('rechaza un consultorio de otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        consultorioPerteneceA: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(
      service.crear(actor(), { ...CUERPO_TURNO, idConsultorio: CONSULTORIO }),
    ).rejects.toMatchObject({ status: 400, code: 'CONSULTORIO_INVALIDO' });

    expect(repository.crear).not.toHaveBeenCalled();
  });

  it('valida el consultorio y lo persiste', async () => {
    const { service, repository } = buildService();

    await service.crear(actor(), {
      ...CUERPO_TURNO,
      idConsultorio: CONSULTORIO,
    });

    expect(repository.consultorioPerteneceA).toHaveBeenCalledWith(
      CONSULTORIO,
      HOSPITAL,
    );
    expect(repository.crear).toHaveBeenCalledWith(
      expect.objectContaining({ idConsultorio: CONSULTORIO }),
    );
  });

  it('un turno superpuesto con el medico devuelve 409', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi.fn().mockResolvedValue({ id: null, conflicto: 'medico' }),
      }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 409,
      code: 'TURNO_SUPERPUESTO',
    });
  });

  it('un consultorio ocupado devuelve 409', async () => {
    const { service } = buildService(
      buildRepository({
        crear: vi
          .fn()
          .mockResolvedValue({ id: null, conflicto: 'consultorio' }),
      }),
    );

    await expect(service.crear(actor(), CUERPO_TURNO)).rejects.toMatchObject({
      status: 409,
      code: 'CONSULTORIO_OCUPADO',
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

describe('createTurnoService.crearTanda', () => {
  const CUERPO_TANDA = {
    hospitalId: HOSPITAL,
    idPersona: 'med1',
    idEspecialidad: 'e1',
    idConsultorio: null,
    dias: {
      desde: '2099-03-02',
      hasta: '2099-03-02',
      diasSemana: [1, 2, 3, 4, 5, 6, 7],
    },
    franja: { horaInicio: '09:00', horaFin: '11:00' },
    cantidadTurnos: 2,
    publicarInmediatamente: true,
  };

  it('calcula los slots y los delega al repositorio', async () => {
    const { service, repository } = buildService(
      buildRepository({
        crearTanda: vi.fn().mockResolvedValue({ creados: 2, omitidos: [] }),
      }),
    );

    await expect(service.crearTanda(actor(), CUERPO_TANDA)).resolves.toEqual({
      creados: 2,
      omitidos: [],
    });

    expect(repository.crearTanda).toHaveBeenCalledWith({
      idHospital: HOSPITAL,
      idPersona: 'med1',
      idEspecialidad: 'e1',
      idConsultorio: null,
      slots: [
        { fecha: '2099-03-02', horaInicio: '09:00', horaFin: '10:00' },
        { fecha: '2099-03-02', horaInicio: '10:00', horaFin: '11:00' },
      ],
      estadoInicial: 'disponible',
    });
  });

  it('crea la tanda inactiva cuando no se publica de inmediato', async () => {
    const { service, repository } = buildService();

    await service.crearTanda(actor(), {
      ...CUERPO_TANDA,
      publicarInmediatamente: false,
    });

    expect(repository.crearTanda).toHaveBeenCalledWith(
      expect.objectContaining({ estadoInicial: 'inactivo' }),
    );
  });

  it('rechaza una franja que no se puede dividir', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearTanda(actor(), {
        ...CUERPO_TANDA,
        franja: { horaInicio: '09:00', horaFin: '10:00' },
        cantidadTurnos: 7,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'FRANJA_INDIVISIBLE' });

    expect(repository.crearTanda).not.toHaveBeenCalled();
  });

  it('rechaza una tanda enteramente en el pasado', async () => {
    const { service, repository } = buildService();

    await expect(
      service.crearTanda(actor(), {
        ...CUERPO_TANDA,
        dias: {
          desde: '2020-03-02',
          hasta: '2020-03-02',
          diasSemana: [1, 2, 3, 4, 5, 6, 7],
        },
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'TANDA_SIN_TURNOS_FUTUROS',
    });

    expect(repository.crearTanda).not.toHaveBeenCalled();
  });

  it('rechaza un medico no habilitado', async () => {
    const { service } = buildService(
      buildRepository({ medicoHabilitado: vi.fn().mockResolvedValue(false) }),
    );

    await expect(
      service.crearTanda(actor(), CUERPO_TANDA),
    ).rejects.toMatchObject({
      status: 409,
      code: 'MEDICO_NO_HABILITADO',
    });
  });
});

describe('createTurnoService.actualizarConsultorio', () => {
  it('delega la reasignacion en el repositorio', async () => {
    const { service, repository } = buildService();

    await expect(
      service.actualizarConsultorio(actor(), {
        idTurno: 't1',
        hospitalId: HOSPITAL,
        idConsultorio: CONSULTORIO,
      }),
    ).resolves.toEqual({ actualizado: true });

    expect(repository.actualizarConsultorio).toHaveBeenCalledWith({
      idTurno: 't1',
      idHospital: HOSPITAL,
      idConsultorio: CONSULTORIO,
    });
  });

  it('rechaza un consultorio de otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        consultorioPerteneceA: vi.fn().mockResolvedValue(false),
      }),
    );

    await expect(
      service.actualizarConsultorio(actor(), {
        idTurno: 't1',
        hospitalId: HOSPITAL,
        idConsultorio: CONSULTORIO,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'CONSULTORIO_INVALIDO' });

    expect(repository.actualizarConsultorio).not.toHaveBeenCalled();
  });

  it.each([
    ['no_encontrado', 404, 'TURNO_NO_ENCONTRADO'],
    ['estado_no_habilitado', 409, 'TURNO_ESTADO_NO_HABILITADO'],
    ['consultorio', 409, 'CONSULTORIO_OCUPADO'],
    ['medico', 409, 'TURNO_SUPERPUESTO'],
  ] as const)('traduce el motivo %s', async (motivo, status, code) => {
    const { service } = buildService(
      buildRepository({
        actualizarConsultorio: vi
          .fn()
          .mockResolvedValue({ actualizado: false, motivo }),
      }),
    );

    await expect(
      service.actualizarConsultorio(actor(), {
        idTurno: 't1',
        hospitalId: HOSPITAL,
        idConsultorio: null,
      }),
    ).rejects.toMatchObject({ status, code });
  });
});

describe('createTurnoService.darDeBaja', () => {
  it('delega la baja con el autor y el hospital del actor', async () => {
    const { service, repository } = buildService(
      buildRepository({
        darDeBaja: vi.fn().mockResolvedValue({
          dadosDeBaja: ['t1'],
          omitidos: [],
        }),
      }),
    );

    await expect(
      service.darDeBaja(actor(), { hospitalId: HOSPITAL, ids: ['t1'] }),
    ).resolves.toEqual({ dadosDeBaja: ['t1'], omitidos: [] });

    expect(repository.darDeBaja).toHaveBeenCalledWith({
      ids: ['t1'],
      idHospital: HOSPITAL,
      idUsuario: 'u1',
    });
  });
});

describe('createTurnoService.publicarTurnos', () => {
  it('delega la publicacion con el autor y el hospital del actor', async () => {
    const { service, repository } = buildService(
      buildRepository({
        publicarTurnos: vi.fn().mockResolvedValue({
          publicados: ['t1'],
          omitidos: [],
        }),
      }),
    );

    await expect(
      service.publicarTurnos(actor(), { hospitalId: HOSPITAL, ids: ['t1'] }),
    ).resolves.toEqual({ publicados: ['t1'], omitidos: [] });

    expect(repository.publicarTurnos).toHaveBeenCalledWith({
      ids: ['t1'],
      idHospital: HOSPITAL,
      idUsuario: 'u1',
    });
  });
});

describe('createTurnoService.marcarAusentes', () => {
  it('marca solo los solicitados que ya superaron la tolerancia', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-10T12:00:00.000Z'));

    try {
      const repository = buildRepository({
        obtenerMinutosTolerancia: vi.fn().mockResolvedValue(10),
        listarSolicitadosDelDia: vi.fn().mockResolvedValue([
          { id: 'vencido', horaInicio: '08:00' },
          { id: 'en-tolerancia', horaInicio: '09:00' },
          { id: 'futuro', horaInicio: '13:00' },
        ]),
        marcarAusentes: vi.fn().mockResolvedValue(['vencido']),
      });
      const service = createTurnoService({ repository });

      await expect(
        service.marcarAusentes(actor(), {
          // El hospital sale del actor, no del body.
          hospitalId: 'otro',
          fecha: '2026-03-10',
        }),
      ).resolves.toEqual({ actualizados: ['vencido'] });

      expect(repository.listarSolicitadosDelDia).toHaveBeenCalledWith({
        idHospital: HOSPITAL,
        fecha: '2026-03-10',
      });
      expect(repository.marcarAusentes).toHaveBeenCalledWith({
        ids: ['vencido'],
        idHospital: HOSPITAL,
        idUsuario: 'u1',
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('no escribe nada si ningún turno superó la tolerancia', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-10T12:00:00.000Z'));

    try {
      const repository = buildRepository({
        obtenerMinutosTolerancia: vi.fn().mockResolvedValue(10),
        listarSolicitadosDelDia: vi
          .fn()
          .mockResolvedValue([{ id: 'futuro', horaInicio: '13:00' }]),
      });
      const service = createTurnoService({ repository });

      await expect(
        service.marcarAusentes(actor(), {
          hospitalId: HOSPITAL,
          fecha: '2026-03-10',
        }),
      ).resolves.toEqual({ actualizados: [] });

      expect(repository.marcarAusentes).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('createTurnoService.registrarEstado', () => {
  const base = {
    idTurno: 't1',
    hospitalId: HOSPITAL,
    estado: 'cancelado' as const,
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

  it('en_atencion -> atendido sin consultorio asignado devuelve 400', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
        obtenerTurno: vi
          .fn()
          .mockResolvedValue({ ...TURNO_DETALLE, idConsultorio: null }),
      }),
    );

    await expect(
      service.registrarEstado(actor({ idPersona: 'med1' }), {
        ...base,
        estado: 'atendido',
        diagnostico: 'Control',
      }),
    ).rejects.toMatchObject({ status: 400, code: 'CONSULTORIO_REQUERIDO' });

    expect(repository.finalizarAtencion).not.toHaveBeenCalled();
  });

  it('en_atencion -> atendido exige un reporte clínico', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
      }),
    );

    await expect(
      service.registrarEstado(actor({ idPersona: 'med1' }), {
        ...base,
        estado: 'atendido',
      }),
    ).rejects.toMatchObject({ status: 400, code: 'REPORTE_REQUERIDO' });

    expect(repository.finalizarAtencion).not.toHaveBeenCalled();
  });

  it('rechaza finalizar si ambos campos son los textos genéricos', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
      }),
    );

    await expect(
      service.registrarEstado(actor({ idPersona: 'med1' }), {
        ...base,
        estado: 'atendido',
        diagnostico: 'Sin diagnóstico',
        observacion: 'Sin observaciones',
      }),
    ).rejects.toMatchObject({ status: 400, code: 'REPORTE_REQUERIDO' });

    expect(repository.finalizarAtencion).not.toHaveBeenCalled();
  });

  it('en_atencion -> atendido crea el estado y la visita de forma atómica', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('en_atencion', 4)),
      }),
    );

    await expect(
      service.registrarEstado(actor({ idPersona: 'med1' }), {
        ...base,
        estado: 'atendido',
        diagnostico: 'Control de presión',
        observacion: '  ',
      }),
    ).resolves.toMatchObject({ estado: 'atendido' });

    expect(repository.finalizarAtencion).toHaveBeenCalledWith({
      idTurno: 't1',
      idUsuario: 'u1',
      diagnostico: 'Control de presión',
      observacion: null,
    });
    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('solo el médico asignado puede iniciar la atención', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(estado('en_espera', 3)),
      }),
    );

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'en_atencion' }),
    ).rejects.toMatchObject({ status: 403, code: 'TURNO_NO_ASIGNADO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('el médico asignado puede iniciar la atención', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi.fn().mockResolvedValue(estado('en_espera', 3)),
        registrarEstado: vi.fn().mockResolvedValue(estado('en_atencion', 4)),
      }),
    );

    await expect(
      service.registrarEstado(actor({ idPersona: 'med1' }), {
        ...base,
        estado: 'en_atencion',
      }),
    ).resolves.toMatchObject({ estado: 'en_atencion' });

    expect(repository.registrarEstado).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'en_atencion' }),
    );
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
          .mockResolvedValue({ ...TURNO_DETALLE, idHospital: 'otro-hospital' }),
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

  it('rechaza recepcionar un turno fuera de la tolerancia', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('solicitado', 2, { idPaciente: 'p7' })),
        obtenerTurno: vi.fn().mockResolvedValue({
          ...TURNO_DETALLE,
          fecha: '2020-01-01',
          horaInicio: '09:00',
        }),
        obtenerMinutosTolerancia: vi.fn().mockResolvedValue(15),
      }),
    );

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'en_espera' }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'TURNO_FUERA_DE_TOLERANCIA',
    });

    expect(repository.obtenerMinutosTolerancia).toHaveBeenCalledWith(HOSPITAL);
    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('rechaza recepcionar un turno sin consultorio asignado', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('solicitado', 2, { idPaciente: 'p7' })),
        obtenerTurno: vi
          .fn()
          .mockResolvedValue({ ...TURNO_DETALLE, idConsultorio: null }),
      }),
    );

    await expect(
      service.registrarEstado(actor(), { ...base, estado: 'en_espera' }),
    ).rejects.toMatchObject({ status: 400, code: 'CONSULTORIO_REQUERIDO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('no consulta la tolerancia para estados distintos de en_espera', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstadoActual: vi
          .fn()
          .mockResolvedValue(estado('solicitado', 2, { idPaciente: 'p7' })),
      }),
    );

    await service.registrarEstado(actor(), { ...base, estado: 'cancelado' });

    expect(repository.obtenerMinutosTolerancia).not.toHaveBeenCalled();
  });
});

describe('createTurnoService.asignarManual', () => {
  it('asigna el turno disponible al paciente', async () => {
    const { service, repository } = buildService();

    await expect(
      service.asignarManual(actor(), {
        hospitalId: HOSPITAL,
        idTurno: 't1',
        idPaciente: 'p1',
      }),
    ).resolves.toMatchObject({ estado: 'solicitado', idPaciente: 'p1' });

    expect(repository.asignarTurno).toHaveBeenCalledWith({
      idTurno: 't1',
      idHospital: HOSPITAL,
      idPaciente: 'p1',
      idUsuario: 'u1',
    });
  });

  it('traduce paciente inexistente a 400', async () => {
    const { service } = buildService(
      buildRepository({
        asignarTurno: vi
          .fn()
          .mockResolvedValue({ asignado: false, motivo: 'paciente_invalido' }),
      }),
    );

    await expect(
      service.asignarManual(actor(), {
        hospitalId: HOSPITAL,
        idTurno: 't1',
        idPaciente: 'p1',
      }),
    ).rejects.toMatchObject({ status: 400, code: 'PACIENTE_INVALIDO' });
  });

  it('traduce un turno ya tomado a 409', async () => {
    const { service } = buildService(
      buildRepository({
        asignarTurno: vi.fn().mockResolvedValue({
          asignado: false,
          motivo: 'estado_no_habilitado',
        }),
      }),
    );

    await expect(
      service.asignarManual(actor(), {
        hospitalId: HOSPITAL,
        idTurno: 't1',
        idPaciente: 'p1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'TURNO_NO_DISPONIBLE' });
  });

  it('traduce un turno inexistente a 404', async () => {
    const { service } = buildService(
      buildRepository({
        asignarTurno: vi
          .fn()
          .mockResolvedValue({ asignado: false, motivo: 'no_encontrado' }),
      }),
    );

    await expect(
      service.asignarManual(actor(), {
        hospitalId: HOSPITAL,
        idTurno: 't1',
        idPaciente: 'p1',
      }),
    ).rejects.toMatchObject({ status: 404, code: 'TURNO_NO_ENCONTRADO' });
  });
});

describe('createTurnoService.solicitar', () => {
  const base = {
    idTurno: 't1',
    hospitalId: HOSPITAL,
    idPaciente: 'p1',
  };

  it('el paciente reserva su propio turno', async () => {
    const { service, repository } = buildService();

    await expect(
      service.solicitar(actor({ idPersona: 'p1' }), base),
    ).resolves.toMatchObject({ estado: 'solicitado', idPaciente: 'p1' });

    expect(repository.asignarTurno).toHaveBeenCalledWith({
      idTurno: 't1',
      idHospital: HOSPITAL,
      idPaciente: 'p1',
      idUsuario: 'u1',
    });
  });

  it('rechaza reservar para otra persona', async () => {
    const { service, repository } = buildService();

    await expect(
      service.solicitar(actor({ idPersona: 'p2' }), base),
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    expect(repository.asignarTurno).not.toHaveBeenCalled();
  });

  it('rechaza si el usuario no tiene persona asociada', async () => {
    const { service, repository } = buildService();

    await expect(
      service.solicitar(actor({ idPersona: null }), base),
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    expect(repository.asignarTurno).not.toHaveBeenCalled();
  });

  it('rechaza un turno en el pasado', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerTurno: vi.fn().mockResolvedValue({
          ...TURNO_DETALLE,
          fecha: '2020-01-01',
        }),
      }),
    );

    await expect(
      service.solicitar(actor({ idPersona: 'p1' }), base),
    ).rejects.toMatchObject({ status: 400, code: 'TURNO_EN_PASADO' });

    expect(repository.asignarTurno).not.toHaveBeenCalled();
  });

  it('no deja reservar un turno de otro hospital', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerTurno: vi
          .fn()
          .mockResolvedValue({ ...TURNO_DETALLE, idHospital: 'otro' }),
      }),
    );

    await expect(
      service.solicitar(actor({ idPersona: 'p1' }), base),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_NO_PERMITIDO' });

    expect(repository.asignarTurno).not.toHaveBeenCalled();
  });
});

describe('createTurnoService.cancelarSolicitud', () => {
  const base = { idTurno: 't1' };

  function conSolicitud(
    overrides: Partial<Parameters<typeof buildRepository>[0]> = {},
  ) {
    return buildRepository({
      obtenerEstadoActual: vi
        .fn()
        .mockResolvedValue(estado('solicitado', 2, { idPaciente: 'p1' })),
      registrarEstado: vi
        .fn()
        .mockResolvedValue(estado('disponible', 3, { idPaciente: null })),
      ...overrides,
    });
  }

  it('libera el turno del propio paciente', async () => {
    const repository = conSolicitud();
    const service = createTurnoService({ repository });

    await expect(
      service.cancelarSolicitud(actor({ idPersona: 'p1' }), base),
    ).resolves.toMatchObject({ estado: 'disponible', idPaciente: null });

    expect(repository.registrarEstado).toHaveBeenCalledWith({
      idTurno: 't1',
      idUsuario: 'u1',
      idPaciente: null,
      estado: 'disponible',
    });
  });

  it('rechaza cancelar la solicitud de otro paciente', async () => {
    const repository = conSolicitud();
    const service = createTurnoService({ repository });

    await expect(
      service.cancelarSolicitud(actor({ idPersona: 'p2' }), base),
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('rechaza si no hay una solicitud pendiente', async () => {
    const repository = conSolicitud({
      obtenerEstadoActual: vi
        .fn()
        .mockResolvedValue(estado('en_espera', 3, { idPaciente: 'p1' })),
    });
    const service = createTurnoService({ repository });

    await expect(
      service.cancelarSolicitud(actor({ idPersona: 'p1' }), base),
    ).rejects.toMatchObject({ status: 409, code: 'TRANSICION_INVALIDA' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('rechaza un turno en el pasado', async () => {
    const repository = conSolicitud({
      obtenerTurno: vi
        .fn()
        .mockResolvedValue({ ...TURNO_DETALLE, fecha: '2020-01-01' }),
    });
    const service = createTurnoService({ repository });

    await expect(
      service.cancelarSolicitud(actor({ idPersona: 'p1' }), base),
    ).rejects.toMatchObject({ status: 400, code: 'TURNO_EN_PASADO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });

  it('no deja cancelar un turno de otro hospital', async () => {
    const repository = conSolicitud({
      obtenerTurno: vi
        .fn()
        .mockResolvedValue({ ...TURNO_DETALLE, idHospital: 'otro' }),
    });
    const service = createTurnoService({ repository });

    await expect(
      service.cancelarSolicitud(actor({ idPersona: 'p1' }), base),
    ).rejects.toMatchObject({ status: 403, code: 'HOSPITAL_NO_PERMITIDO' });

    expect(repository.registrarEstado).not.toHaveBeenCalled();
  });
});

describe('createTurnoService.listarVisitas', () => {
  it('delega el filtro en el repositorio', async () => {
    const { service, repository } = buildService();

    await expect(
      service.listarVisitas({ idPaciente: 'p1', limite: 50 }),
    ).resolves.toEqual([]);

    expect(repository.listarVisitas).toHaveBeenCalledWith({
      idPaciente: 'p1',
      limite: 50,
    });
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

  it('no duplica la visita que ya creó la finalización atómica', async () => {
    const { service, repository } = buildService(
      buildRepository({
        obtenerEstado: vi
          .fn()
          .mockResolvedValue(estado('atendido', 5, { idPaciente: 'p1' })),
        existeVisita: vi.fn().mockResolvedValue(true),
      }),
    );

    await expect(
      service.registrarVisita(actor(), { ...base, observacion: 'ok' }),
    ).rejects.toMatchObject({ status: 409, code: 'VISITA_YA_REGISTRADA' });

    expect(repository.registrarVisita).not.toHaveBeenCalled();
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
          .mockResolvedValue({ ...TURNO_DETALLE, idHospital: 'otro-hospital' }),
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
