import { describe, expect, it, vi } from 'vitest';

import { createAuthService } from '../src/modules/auth/auth.service.js';
import type {
  AuthDependencies,
  RepositoryContext,
} from '../src/modules/auth/auth.service.js';
import type { HospitalRepository } from '../src/modules/hospital/hospital.repository.js';
import type { PacienteRepository } from '../src/modules/paciente/paciente.repository.js';
import type { PermisoRepository } from '../src/modules/permiso/permiso.repository.js';
import type {
  PersonaCreada,
  PersonaRepository,
} from '../src/modules/persona/persona.repository.js';
import type {
  MatriculaProfesional,
  ProfesionalRepository,
} from '../src/modules/profesional/profesional.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';
import type { PasswordHasher } from '../src/lib/password.js';
import type { TokenService } from '../src/lib/jwt.js';

const input = {
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: 30123456,
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino' as const,
  telefono: '+54 11 5555 1234',
  domicilio: 'Av. Siempre Viva 742',
  email: 'ana@example.com',
  password: 'secreto123',
  passwordConfirmation: 'secreto123',
};

const PERSONA_FICHA: PersonaCreada = {
  id: 'persona-1',
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: 30123456,
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino',
  telefono: '+54 11 5555 1234',
  email: 'ana@example.com',
  domicilio: 'Av. Siempre Viva 742',
};

function buildDeps(overrides?: {
  persona?: Partial<PersonaRepository>;
  usuario?: Partial<UsuarioRepository>;
  rol?: Partial<RolRepository>;
  usuarioRol?: Partial<UsuarioRolRepository>;
  paciente?: Partial<PacienteRepository>;
  profesional?: Pick<ProfesionalRepository, 'listarMatriculas'>;
  permiso?: Partial<PermisoRepository>;
  hospital?: Partial<HospitalRepository>;
  tokenService?: Partial<TokenService>;
  hasher?: Partial<PasswordHasher>;
}) {
  const personaCreada: PersonaCreada = PERSONA_FICHA;
  const persona: PersonaRepository = {
    buscarPorNumeroDocumento: vi.fn().mockResolvedValue(undefined),
    buscarPorEmail: vi.fn().mockResolvedValue(undefined),
    buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
    crear: vi.fn().mockResolvedValue(personaCreada),
    obtenerPorId: vi.fn().mockResolvedValue(personaCreada),
    actualizar: vi.fn().mockResolvedValue(personaCreada),
    ...overrides?.persona,
  };
  const usuario: UsuarioRepository = {
    crear: vi
      .fn()
      .mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
    buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
    buscarActivoPorId: vi.fn().mockResolvedValue(undefined),
    buscarPorId: vi.fn().mockResolvedValue(undefined),
    buscarPorPersona: vi.fn().mockResolvedValue(undefined),
    buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash'),
    listar: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listarPorHospital: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    actualizarPasswordHash: vi.fn().mockResolvedValue(undefined),
    resetearPassword: vi.fn().mockResolvedValue(undefined),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    reactivar: vi.fn().mockResolvedValue(undefined),
    ...overrides?.usuario,
  };
  const rol: RolRepository = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-paciente' }),
    listarActivos: vi.fn().mockResolvedValue([]),
    listarConPermisosActivos: vi.fn().mockResolvedValue([]),
    buscarActivoPorId: vi.fn().mockResolvedValue(undefined),
    reemplazarPermisos: vi.fn().mockResolvedValue(undefined),
    ...overrides?.rol,
  };
  const usuarioRol: UsuarioRolRepository = {
    asignar: vi.fn().mockResolvedValue(undefined),
    crearAsignacion: vi.fn().mockResolvedValue(undefined),
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    listarTodasPorUsuario: vi.fn().mockResolvedValue([]),
    listarActivasDeUsuarios: vi.fn().mockResolvedValue([]),
    buscarAsignacionPorId: vi.fn().mockResolvedValue(undefined),
    buscarAsignacionActivaPorRol: vi.fn().mockResolvedValue(undefined),
    revocarAsignacion: vi.fn().mockResolvedValue(undefined),
    contarAsignacionesActivas: vi.fn().mockResolvedValue(0),
    listarPorUsuario: vi.fn().mockResolvedValue([]),
    listarPorHospital: vi.fn().mockResolvedValue([]),
    darDeBajaAsignacion: vi.fn().mockResolvedValue(undefined),
    listarAsignacionesPorIds: vi.fn().mockResolvedValue([]),
    ...overrides?.usuarioRol,
  };
  const paciente: PacienteRepository = {
    crear: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
    asegurarActivo: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
    buscarPorUsuario: vi.fn().mockResolvedValue(undefined),
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtenerPorId: vi.fn().mockResolvedValue(undefined),
    listarCondiciones: vi.fn().mockResolvedValue([]),
    actualizar: vi.fn().mockResolvedValue(undefined),
    crearPersonaYPaciente: vi
      .fn()
      .mockResolvedValue({ idPersona: 'persona-1' }),
    ...overrides?.paciente,
  };
  const profesional = {
    listarMatriculas: vi.fn().mockResolvedValue([] as MatriculaProfesional[]),
    ...overrides?.profesional,
  } as unknown as ProfesionalRepository;
  const permiso: PermisoRepository = {
    listarNombresAgrupadosPorRol: vi.fn().mockResolvedValue(new Map()),
    listarActivos: vi.fn().mockResolvedValue([]),
    listarActivosPorIds: vi.fn().mockResolvedValue([]),
    ...overrides?.permiso,
  };
  const hospital: HospitalRepository = {
    listarPorIds: vi.fn().mockResolvedValue([]),
    listar: vi.fn().mockResolvedValue([]),
    crear: vi.fn().mockResolvedValue({ id: 'hospital-1' }),
    actualizar: vi.fn().mockResolvedValue(true),
    obtenerConfiguracion: vi
      .fn()
      .mockResolvedValue({ id: 'hospital-1', minutosTolerancia: 0 }),
    actualizarConfiguracion: vi.fn().mockResolvedValue(true),
    marcarBaja: vi.fn().mockResolvedValue(true),
    reactivar: vi.fn().mockResolvedValue(false),
    existeActivo: vi.fn().mockResolvedValue(true),
    obtenerLogoToken: vi.fn().mockResolvedValue(undefined),
    actualizarLogoToken: vi.fn().mockResolvedValue(true),
    ...overrides?.hospital,
  };
  const tokenService: TokenService = {
    sign: vi.fn().mockResolvedValue('jwt-firmado'),
    verify: vi.fn().mockResolvedValue({ sub: 'usuario-1' }),
    ...overrides?.tokenService,
  };
  const repos: RepositoryContext = {
    persona,
    usuario,
    rol,
    usuarioRol,
    paciente,
  };
  const transaction = <T>(
    fn: (repos: RepositoryContext) => Promise<T>,
  ): Promise<T> => fn(repos);
  const hasher = {
    hash: vi.fn().mockResolvedValue('hash-seguro'),
    verify: vi.fn().mockResolvedValue(true),
    ...overrides?.hasher,
  };
  const deps: AuthDependencies = {
    transaction,
    hasher,
    personaRepository: persona,
    usuarioRepository: usuario,
    usuarioRolRepository: usuarioRol,
    pacienteRepository: paciente,
    permisoRepository: permiso,
    hospitalRepository: hospital,
    profesionalRepository: profesional,
    tokenService,
    expiresInSeconds: 28800,
  };
  const service = createAuthService(deps);
  return {
    service,
    persona,
    usuario,
    rol,
    usuarioRol,
    paciente,
    profesional,
    permiso,
    hospital,
    tokenService,
    hasher,
  };
}

describe('authService.signUp', () => {
  it('crea persona y usuario y devuelve los datos públicos', async () => {
    const { service, persona, usuario } = buildDeps();

    const result = await service.signUp(input);

    expect(persona.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Ana',
        numeroDocumento: 30123456,
        email: 'ana@example.com',
      }),
    );
    expect(usuario.crear).toHaveBeenCalledWith({
      personaId: 'persona-1',
      passwordHash: 'hash-seguro',
    });
    expect(result).toEqual({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    expect(JSON.stringify(result)).not.toContain('secreto123');
  });

  it('guarda el hash y no la contraseña en texto plano', async () => {
    const { service, usuario, hasher } = buildDeps();

    await service.signUp(input);

    expect(hasher.hash).toHaveBeenCalledWith('secreto123');
    expect(usuario.crear).toHaveBeenCalledWith(
      expect.objectContaining({ passwordHash: 'hash-seguro' }),
    );
  });

  it('rechaza un documento ya registrado sin crear nada', async () => {
    const { service, persona, usuario } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
      usuario: {
        buscarPorPersona: vi.fn().mockResolvedValue({
          id: 'usuario-existente',
          fechaBaja: null,
          nombre: 'Ana',
          apellido: 'Pérez',
        }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'DOCUMENT_ALREADY_REGISTERED',
    });
    expect(persona.actualizar).not.toHaveBeenCalled();
    expect(persona.crear).not.toHaveBeenCalled();
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('rechaza un documento cuyo usuario está dado de baja', async () => {
    const { service, persona, usuario } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
      usuario: {
        buscarPorPersona: vi.fn().mockResolvedValue({
          id: 'usuario-baja',
          fechaBaja: new Date('2026-01-01'),
          nombre: 'Ana',
          apellido: 'Pérez',
        }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'DOCUMENT_ALREADY_REGISTERED',
    });
    expect(persona.actualizar).not.toHaveBeenCalled();
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('vincula una cuenta nueva a la ficha de recepción y no duplica el paciente', async () => {
    const { service, persona, usuario, paciente } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
        buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
        actualizar: vi.fn().mockResolvedValue({
          ...PERSONA_FICHA,
          telefono: '+54 11 4444 0000',
        }),
      },
      paciente: {
        asegurarActivo: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
      },
    });

    const result = await service.signUp({
      ...input,
      telefono: '+54 11 4444 0000',
    });

    expect(persona.actualizar).toHaveBeenCalledWith('persona-1', {
      nombre: 'Ana',
      apellido: 'Pérez',
      fechaNacimiento: '1990-05-14',
      sexo: 'Femenino',
      telefono: '+54 11 4444 0000',
      email: 'ana@example.com',
      domicilio: 'Av. Siempre Viva 742',
    });
    expect(persona.crear).not.toHaveBeenCalled();
    expect(usuario.crear).toHaveBeenCalledWith({
      personaId: 'persona-1',
      passwordHash: 'hash-seguro',
    });
    expect(paciente.asegurarActivo).toHaveBeenCalledWith('persona-1');
    expect(paciente.crear).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      personaId: 'persona-1',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
  });

  it('asegura la fila de paciente si la ficha de recepción no la tenía', async () => {
    const { service, paciente } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
        buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
      },
    });

    await service.signUp(input);

    expect(paciente.asegurarActivo).toHaveBeenCalledWith('persona-1');
  });

  it('rechaza el onboarding si la fecha de nacimiento no coincide', async () => {
    const { service, persona, usuario } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
    });

    await expect(
      service.signUp({ ...input, fechaNacimiento: '1991-01-01' }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'DOCUMENTO_NO_VERIFICADO',
    });
    expect(persona.actualizar).not.toHaveBeenCalled();
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('permite completar la fecha si la ficha no la tenía cargada', async () => {
    const { service, persona } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi
          .fn()
          .mockResolvedValue({ ...PERSONA_FICHA, fechaNacimiento: null }),
        buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
      },
    });

    await service.signUp(input);

    expect(persona.actualizar).toHaveBeenCalledWith(
      'persona-1',
      expect.objectContaining({ fechaNacimiento: '1990-05-14' }),
    );
  });

  it('rechaza si el email de la ficha pertenece a otra persona', async () => {
    const { service, persona } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
        buscarPorEmailExcluyendo: vi
          .fn()
          .mockResolvedValue({ id: 'otra-persona' }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
    });
    expect(persona.actualizar).not.toHaveBeenCalled();
  });

  it('rechaza un correo ya registrado sin crear nada', async () => {
    const { service, persona, usuario } = buildDeps({
      persona: {
        buscarPorEmail: vi.fn().mockResolvedValue({ id: 'existente' }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
    });
    expect(persona.crear).not.toHaveBeenCalled();
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('propaga el error si falla la creación del usuario (sin resultado parcial)', async () => {
    const { service } = buildDeps({
      usuario: {
        crear: vi.fn().mockRejectedValue(new Error('falló la base')),
      },
    });

    await expect(service.signUp(input)).rejects.toThrow('falló la base');
  });

  it('asigna PACIENTE global y crea paciente en la misma transacción', async () => {
    const { service, usuarioRol, paciente } = buildDeps();

    await service.signUp(input);

    expect(usuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: 'usuario-1',
      idRol: 'rol-paciente',
      idHospital: null,
    });
    expect(paciente.asegurarActivo).toHaveBeenCalledWith('persona-1');
  });

  it('falla con 500 si el rol PACIENTE no está sembrado', async () => {
    const { service, usuarioRol, paciente } = buildDeps({
      rol: { buscarPorNombre: vi.fn().mockResolvedValue(undefined) },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 500,
      code: 'REQUIRED_ROLE_MISSING',
    });
    expect(usuarioRol.asignar).not.toHaveBeenCalled();
    expect(paciente.asegurarActivo).not.toHaveBeenCalled();
  });
});

describe('authService.checkDocumento', () => {
  it('informa disponible cuando no existe una persona con ese documento', async () => {
    const { service } = buildDeps();

    await expect(service.checkDocumento(30123456)).resolves.toEqual({
      estado: 'disponible',
      verificable: false,
    });
  });

  it('informa registrado cuando la persona ya tiene usuario', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
      usuario: {
        buscarPorPersona: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          fechaBaja: null,
          nombre: 'Ana',
          apellido: 'Pérez',
        }),
      },
    });

    await expect(service.checkDocumento(30123456)).resolves.toEqual({
      estado: 'registrado',
      tieneRolPaciente: false,
      verificable: false,
    });
  });

  it('devuelve una pista enmascarada si la ficha no tiene cuenta y falta verificar', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
    });

    await expect(service.checkDocumento(30123456)).resolves.toEqual({
      estado: 'registrable',
      verificable: true,
      prefillMascarado: { nombre: 'A***', apellido: 'P****' },
    });
  });

  it('devuelve el prefill completo si el DNI y la fecha coinciden', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
    });

    await expect(
      service.checkDocumento(30123456, '1990-05-14'),
    ).resolves.toEqual({
      estado: 'registrable',
      verificable: true,
      prefill: {
        nombre: 'Ana',
        apellido: 'Pérez',
        fechaNacimiento: '1990-05-14',
        sexo: 'Femenino',
        telefono: '+54 11 5555 1234',
        domicilio: 'Av. Siempre Viva 742',
        email: 'ana@example.com',
      },
    });
  });

  it('no es verificable si la ficha no tiene fecha de nacimiento', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi
          .fn()
          .mockResolvedValue({ ...PERSONA_FICHA, fechaNacimiento: null }),
      },
    });

    await expect(
      service.checkDocumento(30123456, '1990-05-14'),
    ).resolves.toMatchObject({
      estado: 'registrable',
      verificable: false,
      prefillMascarado: { nombre: 'A***', apellido: 'P****' },
    });
  });
});

describe('authService.checkEmail', () => {
  it('informa disponible cuando no existe una persona con ese email', async () => {
    const { service } = buildDeps();

    await expect(service.checkEmail('ana@example.com')).resolves.toEqual({
      estado: 'disponible',
    });
  });

  it('informa registrado cuando el email pertenece a una persona con usuario', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorEmail: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
      usuario: {
        buscarPorPersona: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          fechaBaja: null,
          nombre: 'Ana',
          apellido: 'Pérez',
        }),
      },
    });

    await expect(service.checkEmail('ana@example.com')).resolves.toEqual({
      estado: 'registrado',
    });
  });

  it('admite el email propio de la ficha sin cuenta durante el onboarding', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorEmail: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
    });

    await expect(
      service.checkEmail('ana@example.com', 30123456),
    ).resolves.toEqual({ estado: 'registrable' });
  });

  it('rechaza el email de una ficha ajena sin cuenta', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorEmail: vi.fn().mockResolvedValue(PERSONA_FICHA),
      },
    });

    await expect(
      service.checkEmail('ana@example.com', 30999999),
    ).resolves.toEqual({ estado: 'registrado' });
  });
});

const credenciales = { email: 'ana@example.com', password: 'secreto123' };

const usuarioActivo = {
  id: 'usuario-1',
  personaId: 'persona-1',
  nombre: 'Ana',
  apellido: 'Pérez',
  email: 'ana@example.com',
  passwordHash: 'hash-seguro',
  fechaBaja: null,
};

describe('authService.signIn', () => {
  it('devuelve un token cuando las credenciales son válidas', async () => {
    const { service, tokenService, hasher } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(usuarioActivo),
      },
    });

    await expect(service.signIn(credenciales)).resolves.toEqual({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
    expect(hasher.verify).toHaveBeenCalledWith('secreto123', 'hash-seguro');
    expect(tokenService.sign).toHaveBeenCalledWith({ sub: 'usuario-1' });
  });

  it('rechaza con 401 genérico si la contraseña es incorrecta', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(usuarioActivo),
      },
      hasher: { hash: vi.fn(), verify: vi.fn().mockResolvedValue(false) },
    });

    await expect(service.signIn(credenciales)).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('ejecuta verify con un hash dummy si el email no existe (Review Focus)', async () => {
    const { service, hasher } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
      },
      hasher: { hash: vi.fn(), verify: vi.fn().mockResolvedValue(false) },
    });

    await expect(service.signIn(credenciales)).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
    expect(hasher.verify).toHaveBeenCalledOnce();
    const [, hashArg] = (hasher.verify as ReturnType<typeof vi.fn>).mock
      .calls[0];
    expect(hashArg).toContain('$argon2');
  });

  it('rechaza con el mismo 401 una cuenta inactiva (Review Focus)', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue({
          ...usuarioActivo,
          fechaBaja: new Date(),
        }),
      },
    });

    await expect(service.signIn(credenciales)).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'El correo o la contraseña no son correctos.',
    });
  });
});

describe('authService.getSession', () => {
  it('compone persona, roles con sus permisos y hospitales', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          personaId: 'persona-1',
          nombre: 'Ana',
          apellido: 'Pérez',
          email: 'ana@example.com',
          mustChangePassword: true,
        }),
      },
      usuarioRol: {
        asignar: vi.fn(),
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
          {
            idRol: 'rol-medico',
            rolNombre: 'MEDICO',
            idHospital: 'hospital-1',
          },
        ]),
      },
      permiso: {
        listarNombresAgrupadosPorRol: vi.fn().mockResolvedValue(
          new Map([
            ['rol-paciente', []],
            ['rol-medico', ['ver_turnos', 'editar_perfil']],
          ]),
        ),
      },
      hospital: {
        listarPorIds: vi.fn().mockResolvedValue([
          {
            id: 'hospital-1',
            nombre: 'Hospital Neuquén',
            logoUrl: '/logos/token-hospital/hospital-logo.png',
          },
        ]),
      },
    });

    await expect(service.getSession('usuario-1')).resolves.toEqual({
      usuario: {
        id: 'usuario-1',
        personaId: 'persona-1',
        mustChangePassword: true,
      },
      persona: {
        id: 'persona-1',
        nombre: 'Ana',
        apellido: 'Pérez',
        email: 'ana@example.com',
        numeroDocumento: 30123456,
        telefono: '+54 11 5555 1234',
        fechaNacimiento: '1990-05-14',
        sexo: 'Femenino',
        domicilio: 'Av. Siempre Viva 742',
        obraSocial: null,
        matriculas: [],
      },
      roles: [
        {
          id: 'rol-paciente',
          nombre: 'PACIENTE',
          idHospital: null,
          permisos: [],
        },
        {
          id: 'rol-medico',
          nombre: 'MEDICO',
          idHospital: 'hospital-1',
          permisos: ['ver_turnos', 'editar_perfil'],
        },
      ],
      hospitales: [
        {
          id: 'hospital-1',
          nombre: 'Hospital Neuquén',
          logoUrl: '/logos/token-hospital/hospital-logo.png',
          roles: ['MEDICO'],
        },
      ],
    });
  });

  it('publica obra social y solo las matrículas de los roles asignados', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          personaId: 'persona-1',
          nombre: 'Ana',
          apellido: 'Pérez',
          email: 'ana@example.com',
          mustChangePassword: false,
        }),
      },
      usuarioRol: {
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
          {
            idRol: 'rol-farmaceuta',
            rolNombre: 'FARMACEUTA',
            idHospital: 'hospital-1',
          },
        ]),
      },
      paciente: {
        obtenerPorId: vi.fn().mockResolvedValue({
          obraSocial: 'OSDE',
        }) as unknown as PacienteRepository['obtenerPorId'],
      },
      profesional: {
        listarMatriculas: vi.fn().mockResolvedValue([
          { subtipo: 'medico', numeroMatricula: 'MAT-1' },
          { subtipo: 'farmaceuta', numeroMatricula: 'MAT-2' },
        ]),
      },
    });

    const session = await service.getSession('usuario-1');

    expect(session.persona.obraSocial).toBe('OSDE');
    expect(session.persona.matriculas).toEqual([
      { subtipo: 'farmaceuta', numeroMatricula: 'MAT-2' },
    ]);
  });

  it('no publica obra social si el usuario no tiene el rol PACIENTE', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          personaId: 'persona-1',
          nombre: 'Ana',
          apellido: 'Pérez',
          email: 'ana@example.com',
          mustChangePassword: false,
        }),
      },
      usuarioRol: {
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          {
            idRol: 'rol-medico',
            rolNombre: 'MEDICO',
            idHospital: 'hospital-1',
          },
        ]),
      },
    });

    const session = await service.getSession('usuario-1');

    expect(session.persona).not.toHaveProperty('obraSocial');
  });

  it('falla con 401 UNAUTHENTICATED si el usuario no está activo', async () => {
    const { service } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(undefined) },
    });

    await expect(service.getSession('usuario-1')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  it('no expone el hash en la sesión (Review Focus)', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          personaId: 'persona-1',
          nombre: 'Ana',
          apellido: 'Pérez',
          email: 'ana@example.com',
          mustChangePassword: false,
        }),
      },
    });

    const session = await service.getSession('usuario-1');

    expect(JSON.stringify(session)).not.toContain('password');
    expect(JSON.stringify(session)).not.toContain('hash');
  });
});

const USUARIO_ACTIVO = {
  id: 'usuario-1',
  personaId: 'persona-1',
  nombre: 'Ana',
  apellido: 'Pérez',
  email: 'ana@example.com',
  mustChangePassword: true,
};

describe('authService.cambiarPassword', () => {
  const input = {
    passwordActual: 'secreto123',
    passwordNuevo: 'otroSecreto456',
    passwordConfirmacion: 'otroSecreto456',
  };

  it('verifica la clave actual y guarda el hash nuevo', async () => {
    const { service, usuario, hasher } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
    });

    await service.cambiarPassword('usuario-1', input);

    expect(hasher.verify).toHaveBeenCalledWith('secreto123', 'hash-actual');
    expect(hasher.hash).toHaveBeenCalledWith('otroSecreto456');
    expect(usuario.actualizarPasswordHash).toHaveBeenCalledWith(
      'usuario-1',
      'hash-seguro',
    );
  });

  it('rechaza con 401 PASSWORD_INCORRECTA sin tocar el repositorio', async () => {
    const { service, usuario, hasher } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
      hasher: { verify: vi.fn().mockResolvedValue(false) },
    });

    await expect(
      service.cambiarPassword('usuario-1', input),
    ).rejects.toMatchObject({ status: 401, code: 'PASSWORD_INCORRECTA' });
    expect(hasher.hash).not.toHaveBeenCalled();
    expect(usuario.actualizarPasswordHash).not.toHaveBeenCalled();
  });

  it('falla con 404 si el usuario está dado de baja', async () => {
    const { service, usuario } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(undefined) },
    });

    await expect(
      service.cambiarPassword('usuario-1', input),
    ).rejects.toMatchObject({ status: 404, code: 'USUARIO_NO_ENCONTRADO' });
    expect(usuario.actualizarPasswordHash).not.toHaveBeenCalled();
  });
});

describe('authService.actualizarPerfil', () => {
  it('normaliza el email y actualiza la persona', async () => {
    const { service, persona } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
      persona: {
        buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
      },
    });

    await service.actualizarPerfil('usuario-1', {
      passwordActual: 'secreto123',
      email: '  Nuevo@Correo.COM ',
      telefono: '  299 123 4567 ',
    });

    expect(persona.buscarPorEmailExcluyendo).toHaveBeenCalledWith(
      'nuevo@correo.com',
      'persona-1',
    );
    expect(persona.actualizar).toHaveBeenCalledWith('persona-1', {
      email: 'nuevo@correo.com',
      telefono: '299 123 4567',
    });
  });

  it('rechaza con 409 si el email ya lo usa otra persona (Review Focus)', async () => {
    const { service, persona } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
      persona: {
        buscarPorEmailExcluyendo: vi
          .fn()
          .mockResolvedValue({ id: 'persona-2' }),
      },
    });

    await expect(
      service.actualizarPerfil('usuario-1', {
        passwordActual: 'secreto123',
        email: 'ocupado@correo.com',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'EMAIL_DUPLICADO' });
    expect(persona.actualizar).not.toHaveBeenCalled();
  });

  it('no toca la contraseña: must_change_password sigue igual (Review Focus)', async () => {
    const { service, usuario } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
    });

    await service.actualizarPerfil('usuario-1', {
      passwordActual: 'secreto123',
      telefono: '299 123 4567',
    });

    expect(usuario.actualizarPasswordHash).not.toHaveBeenCalled();
  });

  it('no escribe la persona si no llega ningún campo a actualizar', async () => {
    const { service, persona } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
    });

    await service.actualizarPerfil('usuario-1', {
      passwordActual: 'secreto123',
    });

    expect(persona.actualizar).not.toHaveBeenCalled();
  });

  it('actualiza la obra social de la ficha si el usuario tiene el rol PACIENTE', async () => {
    const { service, paciente } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
      usuarioRol: {
        listarAsignacionesActivas: vi
          .fn()
          .mockResolvedValue([
            { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
          ]),
      },
    });

    await service.actualizarPerfil('usuario-1', {
      passwordActual: 'secreto123',
      obraSocial: '  OSDE  ',
    });

    expect(paciente.asegurarActivo).toHaveBeenCalledWith('persona-1');
    expect(paciente.actualizar).toHaveBeenCalledWith('persona-1', {
      persona: {},
      obraSocial: 'OSDE',
    });
  });

  it('rechaza la obra social sin el rol PACIENTE y no escribe nada', async () => {
    const { service, persona, paciente } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO),
        buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash-actual'),
      },
      usuarioRol: {
        listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
      },
    });

    await expect(
      service.actualizarPerfil('usuario-1', {
        passwordActual: 'secreto123',
        email: 'nuevo@correo.com',
        obraSocial: 'OSDE',
      }),
    ).rejects.toMatchObject({ status: 403, code: 'PERMISO_INSUFICIENTE' });

    expect(persona.actualizar).not.toHaveBeenCalled();
    expect(paciente.actualizar).not.toHaveBeenCalled();
  });
});
