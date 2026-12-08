import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import { AppError } from '../src/lib/http-error.js';
import type { PasswordHasher } from '../src/lib/password.js';
import type { HospitalRepository } from '../src/modules/hospital/hospital.repository.js';
import type { PersonaRepository } from '../src/modules/persona/persona.repository.js';
import type { ProfesionalRepository } from '../src/modules/profesional/profesional.repository.js';
import {
  createProfesionalService,
  type ProfesionalTransactionRunner,
} from '../src/modules/profesional/profesional.service.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function uniqueViolation(constraint: string): Error {
  const error = new Error('violacion de unicidad') as Error & {
    code: string;
    constraint: string;
  };
  error.code = '23505';
  error.constraint = constraint;
  return error;
}

function fkViolation(constraint: string): Error {
  const error = new Error('violacion de fk') as Error & {
    code: string;
    constraint: string;
  };
  error.code = '23503';
  error.constraint = constraint;
  return error;
}

function buildRepository(
  overrides: Partial<ProfesionalRepository> = {},
): ProfesionalRepository {
  return {
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    registrarSubtipo: vi.fn().mockResolvedValue({ idPersona: 'p1' }),
    asignarEspecialidad: vi.fn().mockResolvedValue('insertada'),
    quitarEspecialidad: vi.fn().mockResolvedValue('dada_de_baja'),
    listarEspecialidades: vi.fn().mockResolvedValue([]),
    crearEspecialidad: vi.fn().mockResolvedValue({ id: 'e1' }),
    yaEsProfesional: vi.fn().mockResolvedValue(false),
    tieneSubtipo: vi.fn().mockResolvedValue(false),
    listarMatriculas: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

function buildService(repository: ProfesionalRepository) {
  const personaRepository = {
    buscarPorNumeroDocumento: vi.fn().mockResolvedValue(undefined),
    buscarPorEmail: vi.fn().mockResolvedValue(undefined),
    obtenerPorId: vi.fn(),
    crear: vi.fn(),
  } as unknown as PersonaRepository;
  const usuarioRepository = {
    buscarPorPersona: vi.fn().mockResolvedValue(undefined),
    crear: vi.fn(),
  } as unknown as UsuarioRepository;
  const rolRepository = {
    buscarPorNombre: vi.fn(),
  } as unknown as RolRepository;
  const usuarioRolRepository = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    asignar: vi.fn(),
  } as unknown as UsuarioRolRepository;
  const hospitalRepository = {
    existeActivo: vi.fn().mockResolvedValue(true),
  } as unknown as HospitalRepository;
  const hasher = {
    hash: vi.fn().mockResolvedValue('hash'),
  } as unknown as PasswordHasher;
  const transaction: ProfesionalTransactionRunner = async (fn) =>
    fn({
      profesional: repository,
      persona: personaRepository,
      usuario: usuarioRepository,
      rol: rolRepository,
      usuarioRol: usuarioRolRepository,
    });

  return createProfesionalService({
    repository,
    personaRepository,
    usuarioRepository,
    rolRepository,
    usuarioRolRepository,
    hospitalRepository,
    hasher,
    transaction,
  });
}

const MEDICO = { idPersona: 'p1', numeroMatricula: 'M-123' };

describe('createProfesionalService.registrarMedico', () => {
  it('delega en registrarSubtipo con el subtipo medico', async () => {
    const repository = buildRepository();
    const service = buildService(repository);

    await expect(
      service.registrarMedico({ ...MEDICO, idEspecialidades: ['e1', 'e2'] }),
    ).resolves.toEqual({ idPersona: 'p1' });

    expect(repository.registrarSubtipo).toHaveBeenCalledWith('medico', {
      idPersona: 'p1',
      numeroMatricula: 'M-123',
      idEspecialidades: ['e1', 'e2'],
    });
  });

  it('traduce la violacion de PK del subtipo a 409', async () => {
    // Reinscribir la misma persona como el mismo subtipo choca con la PK antes
    // de llegar al indice de matricula.
    const repository = buildRepository({
      registrarSubtipo: vi
        .fn()
        .mockRejectedValue(uniqueViolation('medico_pkey')),
    });
    const service = buildService(repository);

    await expect(service.registrarMedico(MEDICO)).rejects.toMatchObject({
      status: 409,
      code: 'SUBTIPO_YA_REGISTRADO',
      message: 'La persona ya está registrada como médico.',
    });
  });

  it('traduce la violacion de matricula a 409', async () => {
    const repository = buildRepository({
      registrarSubtipo: vi
        .fn()
        .mockRejectedValue(
          uniqueViolation('medico_numero_matricula_activo_idx'),
        ),
    });
    const service = buildService(repository);

    await expect(service.registrarMedico(MEDICO)).rejects.toMatchObject({
      status: 409,
      code: 'MATRICULA_DUPLICADA',
    });
  });

  it('traduce la violacion de FK del subtipo a 400 PERSONA_INVALIDA', async () => {
    const repository = buildRepository({
      registrarSubtipo: vi
        .fn()
        .mockRejectedValue(
          fkViolation('medico_id_persona_profesional_id_persona_fk'),
        ),
    });
    const service = buildService(repository);

    await expect(service.registrarMedico(MEDICO)).rejects.toMatchObject({
      status: 400,
      code: 'PERSONA_INVALIDA',
    });
  });

  it('deja pasar errores que no son violaciones conocidas', async () => {
    const original = new Error('boom');
    const repository = buildRepository({
      registrarSubtipo: vi.fn().mockRejectedValue(original),
    });
    const service = buildService(repository);

    await expect(service.registrarMedico(MEDICO)).rejects.toBe(original);
  });
});

describe('createProfesionalService subtipos sin especialidades', () => {
  it('rechaza especialidades en un enfermero con 400', async () => {
    const repository = buildRepository();
    const service = buildService(repository);

    await expect(
      service.registrarEnfermero({ ...MEDICO, idEspecialidades: ['e1'] }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'ESPECIALIDADES_NO_APLICAN',
    });
    expect(repository.registrarSubtipo).not.toHaveBeenCalled();
  });

  it('traduce la violacion de matricula de enfermero con su propio indice', async () => {
    const repository = buildRepository({
      registrarSubtipo: vi
        .fn()
        .mockRejectedValue(
          uniqueViolation('enfermero_numero_matricula_activo_idx'),
        ),
    });
    const service = buildService(repository);

    await expect(service.registrarEnfermero(MEDICO)).rejects.toMatchObject({
      status: 409,
      code: 'MATRICULA_DUPLICADA',
    });
  });

  it('registra farmaceuta sin especialidades', async () => {
    const repository = buildRepository();
    const service = buildService(repository);

    await expect(service.registrarFarmaceuta(MEDICO)).resolves.toEqual({
      idPersona: 'p1',
    });
    expect(repository.registrarSubtipo).toHaveBeenCalledWith(
      'farmaceuta',
      expect.objectContaining({ idPersona: 'p1' }),
    );
  });
});

describe('createProfesionalService.asignarEspecialidad', () => {
  it('devuelve el estado del upsert logico', async () => {
    const repository = buildRepository({
      asignarEspecialidad: vi.fn().mockResolvedValue('reactivada'),
    });
    const service = buildService(repository);

    await expect(
      service.asignarEspecialidad({
        idPersona: 'p1',
        idEspecialidad: 'e1',
      }),
    ).resolves.toEqual({
      idPersona: 'p1',
      idEspecialidad: 'e1',
      estado: 'reactivada',
    });
  });

  it('traduce una especialidad inexistente a 400', async () => {
    const repository = buildRepository({
      asignarEspecialidad: vi
        .fn()
        .mockRejectedValue(
          fkViolation('medico_especialidad_id_especialidad_especialidad_id_fk'),
        ),
    });
    const service = buildService(repository);

    await expect(
      service.asignarEspecialidad({ idPersona: 'p1', idEspecialidad: 'e1' }),
    ).rejects.toMatchObject({ status: 400, code: 'ESPECIALIDAD_INVALIDA' });
  });

  it('traduce asignar a un no medico a 400 NO_ES_MEDICO', async () => {
    const repository = buildRepository({
      asignarEspecialidad: vi
        .fn()
        .mockRejectedValue(
          fkViolation('medico_especialidad_id_persona_medico_id_persona_fk'),
        ),
    });
    const service = buildService(repository);

    await expect(
      service.asignarEspecialidad({ idPersona: 'p1', idEspecialidad: 'e1' }),
    ).rejects.toMatchObject({ status: 400, code: 'NO_ES_MEDICO' });
  });
});

describe('createProfesionalService.crearEspecialidad', () => {
  it('normaliza descripcion ausente a null', async () => {
    const repository = buildRepository();
    const service = buildService(repository);

    await service.crearEspecialidad({ nombre: 'Cardiologia' });

    expect(repository.crearEspecialidad).toHaveBeenCalledWith({
      nombre: 'Cardiologia',
      descripcion: null,
    });
  });

  it('traduce nombre duplicado a 409', async () => {
    const repository = buildRepository({
      crearEspecialidad: vi
        .fn()
        .mockRejectedValue(uniqueViolation('especialidad_nombre_activo_idx')),
    });
    const service = buildService(repository);

    await expect(
      service.crearEspecialidad({ nombre: 'Cardiologia' }),
    ).rejects.toMatchObject({ status: 409, code: 'ESPECIALIDAD_DUPLICADA' });
  });
});

describe('createProfesionalService.listar', () => {
  it('reenvia el filtro al repositorio', async () => {
    const repository = buildRepository();
    const service = buildService(repository);

    await service.listar(
      {
        idEspecialidad: 'e1',
        soloActivos: true,
        limit: 20,
        offset: 0,
      },
      {
        usuarioId: 'u1',
        idPersona: null,
        roles: [],
        rolesGlobal: ['SUPER_ADMIN'],
        idHospitalActivo: null,
      } satisfies ActorHospital,
    );

    expect(repository.listar).toHaveBeenCalledWith({
      idEspecialidad: 'e1',
      idHospital: undefined,
      soloActivos: true,
      limit: 20,
      offset: 0,
    });
  });
});

describe('createProfesionalService validacion de entrada', () => {
  it('no propaga AppError del repositorio como error nuevo', async () => {
    const original = new AppError(409, 'OTRO', 'Otro error.');
    const repository = buildRepository({
      registrarSubtipo: vi.fn().mockRejectedValue(original),
    });
    const service = buildService(repository);

    await expect(service.registrarMedico(MEDICO)).rejects.toBe(original);
  });
});

describe('createProfesionalService: jerarquía y ámbito de especialidades', () => {
  const HOSPITAL = '11111111-1111-4111-8111-111111111111';
  const OTRO_HOSPITAL = '22222222-2222-4222-8222-222222222222';

  function buildConActor(idHospitalAsignado: string) {
    const repository = buildRepository();
    const usuarioRepository = {
      buscarPorPersona: vi.fn().mockResolvedValue({ id: 'u2' }),
      crear: vi.fn(),
    } as unknown as UsuarioRepository;
    const usuarioRolRepository = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([
          { idRol: 'r1', rolNombre: 'MEDICO', idHospital: idHospitalAsignado },
        ]),
      asignar: vi.fn(),
    } as unknown as UsuarioRolRepository;
    const hospitalRepository = {
      existeActivo: vi.fn().mockResolvedValue(true),
    } as unknown as HospitalRepository;
    const service = createProfesionalService({
      repository,
      personaRepository: {} as PersonaRepository,
      usuarioRepository,
      usuarioRolRepository,
      rolRepository: {} as RolRepository,
      hospitalRepository,
      hasher: {} as PasswordHasher,
      transaction: (async (fn) =>
        fn({
          profesional: repository,
          persona: {} as PersonaRepository,
          usuario: usuarioRepository,
          rol: {} as RolRepository,
          usuarioRol: usuarioRolRepository,
        })) as ProfesionalTransactionRunner,
    });
    return { service, repository };
  }

  function actor(roles: string[]): ActorHospital {
    return {
      usuarioId: 'u1',
      idPersona: null,
      roles,
      rolesGlobal: [],
      idHospitalActivo: HOSPITAL,
    };
  }

  it('asigna especialidad si el rol activo alcanza y el médico está en el hospital', async () => {
    const { service, repository } = buildConActor(HOSPITAL);

    await expect(
      service.asignarEspecialidad(
        { idPersona: 'p1', idEspecialidad: 'e1', idHospital: HOSPITAL },
        actor(['HOSPITAL_ADMIN']),
      ),
    ).resolves.toMatchObject({ estado: 'insertada' });
    expect(repository.asignarEspecialidad).toHaveBeenCalledWith({
      idPersona: 'p1',
      idEspecialidad: 'e1',
    });
  });

  it('rechaza un rol activo sin jerarquía suficiente', async () => {
    const { service, repository } = buildConActor(HOSPITAL);

    await expect(
      service.asignarEspecialidad(
        { idPersona: 'p1', idEspecialidad: 'e1', idHospital: HOSPITAL },
        actor(['ROL_DESCONOCIDO']),
      ),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ROL_JERARQUIA_INSUFICIENTE',
    });
    expect(repository.asignarEspecialidad).not.toHaveBeenCalled();
  });

  it('rechaza un médico asignado a otro hospital', async () => {
    const { service, repository } = buildConActor(OTRO_HOSPITAL);

    await expect(
      service.quitarEspecialidad(
        { idPersona: 'p1', idEspecialidad: 'e1', idHospital: HOSPITAL },
        actor(['HOSPITAL_ADMIN']),
      ),
    ).rejects.toMatchObject({ status: 403, code: 'MEDICO_NO_HABILITADO' });
    expect(repository.quitarEspecialidad).not.toHaveBeenCalled();
  });

  it('da de baja la especialidad con la misma autoridad que el alta', async () => {
    const { service, repository } = buildConActor(HOSPITAL);

    await expect(
      service.quitarEspecialidad(
        { idPersona: 'p1', idEspecialidad: 'e1', idHospital: HOSPITAL },
        actor(['HOSPITAL_ADMIN']),
      ),
    ).resolves.toMatchObject({ estado: 'dada_de_baja' });
    expect(repository.quitarEspecialidad).toHaveBeenCalledWith({
      idPersona: 'p1',
      idEspecialidad: 'e1',
    });
  });
});
