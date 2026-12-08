import { describe, expect, it, vi } from 'vitest';

import type { PacienteRepository } from '../src/modules/paciente/paciente.repository.js';
import type { PersonaRepository } from '../src/modules/persona/persona.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import { createPacienteService } from '../src/modules/paciente/paciente.service.js';
import type {
  PacienteService,
  PacienteTransactionRunner,
} from '../src/modules/paciente/paciente.service.js';

const ID_PERSONA = '11111111-1111-4111-8111-111111111111';

const FICHA = {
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
} as const;

/** Error de Postgres (23505) tal como lo ve el mapeo de `lib/pg-error`. */
function violacionUnica(constraint: string): {
  code: string;
  constraint: string;
} {
  return { code: '23505', constraint };
}

function buildRepository(
  overrides: Partial<PacienteRepository> = {},
): PacienteRepository {
  return {
    crear: vi.fn().mockResolvedValue({ personaId: ID_PERSONA }),
    asegurarActivo: vi.fn().mockResolvedValue({ personaId: ID_PERSONA }),
    buscarPorUsuario: vi.fn().mockResolvedValue(undefined),
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtenerPorId: vi.fn().mockResolvedValue(undefined),
    listarCondiciones: vi.fn().mockResolvedValue([]),
    actualizar: vi.fn().mockResolvedValue(undefined),
    crearPersonaYPaciente: vi.fn().mockResolvedValue({ idPersona: ID_PERSONA }),
    ...overrides,
  };
}

function buildService(overrides: Partial<PacienteRepository> = {}): {
  service: PacienteService;
  repository: PacienteRepository;
  transaction: PacienteTransactionRunner;
} {
  const repository = buildRepository(overrides);
  const personaRepository = {
    buscarPorNumeroDocumento: vi.fn().mockResolvedValue(undefined),
    buscarPorEmail: vi.fn().mockResolvedValue(undefined),
    buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
    crear: vi.fn(),
    obtenerPorId: vi.fn().mockResolvedValue(undefined),
    actualizar: vi.fn(),
  } as unknown as PersonaRepository;
  const usuarioRepository = {
    buscarPorPersona: vi.fn().mockResolvedValue(undefined),
  } as unknown as UsuarioRepository;
  const usuarioRolRepository = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    asignar: vi.fn(),
  } as unknown as UsuarioRolRepository;
  const rolRepository = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-paciente' }),
  } as unknown as RolRepository;
  const transaction: PacienteTransactionRunner = vi.fn(async (fn) =>
    fn({
      paciente: repository,
      persona: personaRepository,
      usuario: usuarioRepository,
      rol: rolRepository,
      usuarioRol: usuarioRolRepository,
    }),
  );
  const service = createPacienteService({
    repository,
    personaRepository,
    usuarioRepository,
    usuarioRolRepository,
    transaction,
  });
  return { service, repository, transaction };
}

describe('createPacienteService.listar', () => {
  it('mapea pagina/porPagina a limit/offset y propaga la busqueda', async () => {
    const { service, repository } = buildService();

    const resultado = await service.listar({
      search: 'dest',
      obraSocial: 'OSDE',
      pagina: 2,
      porPagina: 10,
    });

    expect(repository.listar).toHaveBeenCalledWith({
      search: 'dest',
      obraSocial: 'OSDE',
      limit: 10,
      offset: 10,
    });
    expect(resultado).toEqual({ filas: [], total: 0 });
  });

  it('sin filtros usa los defaults de paginacion', async () => {
    const { service, repository } = buildService();

    await service.listar({ pagina: 1, porPagina: 20 });

    expect(repository.listar).toHaveBeenCalledWith({
      search: undefined,
      obraSocial: undefined,
      limit: 20,
      offset: 0,
    });
  });
});

describe('createPacienteService.obtener', () => {
  it('devuelve la ficha del paciente', async () => {
    const { service } = buildService({
      obtenerPorId: vi.fn().mockResolvedValue(FICHA),
    });

    await expect(service.obtener(ID_PERSONA)).resolves.toEqual(FICHA);
  });

  it('404 cuando el paciente no existe o esta dado de baja', async () => {
    const { service } = buildService();

    await expect(service.obtener(ID_PERSONA)).rejects.toMatchObject({
      status: 404,
      code: 'PACIENTE_NO_ENCONTRADO',
    });
  });
});

describe('createPacienteService.condiciones', () => {
  it('devuelve las condiciones derivadas de estudios aceptados', async () => {
    const condiciones = [
      { id: 'c1', nombre: 'Hipertensión', tipo: 'Crónica', descripcion: null },
    ];
    const { service, repository } = buildService({
      obtenerPorId: vi.fn().mockResolvedValue(FICHA),
      listarCondiciones: vi.fn().mockResolvedValue(condiciones),
    });

    await expect(service.condiciones(ID_PERSONA)).resolves.toEqual(condiciones);
    expect(repository.listarCondiciones).toHaveBeenCalledWith(ID_PERSONA);
  });

  it('404 cuando el paciente no existe o esta dado de baja', async () => {
    const { service, repository } = buildService();

    await expect(service.condiciones(ID_PERSONA)).rejects.toMatchObject({
      status: 404,
      code: 'PACIENTE_NO_ENCONTRADO',
    });
    expect(repository.listarCondiciones).not.toHaveBeenCalled();
  });
});

describe('createPacienteService.crear', () => {
  it('crea persona y paciente dentro de la transaccion y devuelve idPersona', async () => {
    const { service, repository, transaction } = buildService();

    const input = {
      nombre: 'Juan',
      apellido: 'Pérez',
      numeroDocumento: 30123457,
      sexo: 'Masculino',
      obraSocial: 'OSDE',
    } as const;
    const resultado = await service.crear(input);

    expect(resultado).toEqual({ idPersona: ID_PERSONA });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(repository.crearPersonaYPaciente).toHaveBeenCalledWith({
      ...input,
      fechaNacimiento: null,
      telefono: null,
      email: null,
      domicilio: null,
    });
  });

  it('409 DOCUMENTO_DUPLICADO cuando el documento ya existe', async () => {
    const { service } = buildService({
      crearPersonaYPaciente: vi
        .fn()
        .mockRejectedValue(violacionUnica('persona_numero_documento_key')),
    });

    await expect(
      service.crear({
        nombre: 'Juan',
        apellido: 'Pérez',
        numeroDocumento: 30123457,
        sexo: 'Masculino',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'DOCUMENTO_DUPLICADO' });
  });

  it('409 EMAIL_DUPLICADO cuando el email ya esta registrado', async () => {
    const { service } = buildService({
      crearPersonaYPaciente: vi
        .fn()
        .mockRejectedValue(violacionUnica('persona_email_lower_idx')),
    });

    await expect(
      service.crear({
        nombre: 'Juan',
        apellido: 'Pérez',
        numeroDocumento: 30123457,
        sexo: 'Masculino',
        email: 'juan@example.com',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'EMAIL_DUPLICADO' });
  });

  it('propaga errores que no son de unicidad', async () => {
    const { service } = buildService({
      crearPersonaYPaciente: vi.fn().mockRejectedValue(new Error('db caida')),
    });

    await expect(
      service.crear({
        nombre: 'Juan',
        apellido: 'Pérez',
        numeroDocumento: 30123457,
        sexo: 'Masculino',
      }),
    ).rejects.toThrow('db caida');
  });
});

describe('createPacienteService.actualizar', () => {
  it('actualiza persona y obra social y devuelve la ficha', async () => {
    const actualizada = { ...FICHA, nombre: 'Ana María' };
    const { service, repository } = buildService({
      obtenerPorId: vi.fn().mockResolvedValue(FICHA),
      actualizar: vi.fn().mockResolvedValue(actualizada),
    });

    const resultado = await service.actualizar(ID_PERSONA, {
      nombre: 'Ana María',
      obraSocial: 'IAPOS',
    });

    expect(resultado).toEqual(actualizada);
    expect(repository.actualizar).toHaveBeenCalledWith(ID_PERSONA, {
      persona: { nombre: 'Ana María' },
      obraSocial: 'IAPOS',
    });
  });

  it('404 cuando el paciente no existe o esta dado de baja', async () => {
    const { service, repository } = buildService();

    await expect(
      service.actualizar(ID_PERSONA, { nombre: 'Ana María' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'PACIENTE_NO_ENCONTRADO',
    });
    expect(repository.actualizar).not.toHaveBeenCalled();
  });

  it('409 EMAIL_DUPLICADO si el email ya lo usa otra persona', async () => {
    const { service } = buildService({
      obtenerPorId: vi.fn().mockResolvedValue(FICHA),
      actualizar: vi
        .fn()
        .mockRejectedValue(violacionUnica('persona_email_lower_idx')),
    });

    await expect(
      service.actualizar(ID_PERSONA, { email: 'otra@example.com' }),
    ).rejects.toMatchObject({ status: 409, code: 'EMAIL_DUPLICADO' });
  });
});
