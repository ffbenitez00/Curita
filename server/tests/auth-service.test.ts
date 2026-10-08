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
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioPermisoRepository } from '../src/modules/usuario/usuarioPermiso.repository.js';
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

function buildDeps(overrides?: {
  persona?: Partial<PersonaRepository>;
  usuario?: Partial<UsuarioRepository>;
  rol?: Partial<RolRepository>;
  usuarioRol?: Partial<UsuarioRolRepository>;
  paciente?: Partial<PacienteRepository>;
  usuarioPermiso?: Partial<UsuarioPermisoRepository>;
  permiso?: Partial<PermisoRepository>;
  hospital?: Partial<HospitalRepository>;
  tokenService?: Partial<TokenService>;
  hasher?: Partial<PasswordHasher>;
}) {
  const personaCreada: PersonaCreada = {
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
  const persona: PersonaRepository = {
    buscarPorNumeroDocumento: vi.fn().mockResolvedValue(undefined),
    buscarPorEmail: vi.fn().mockResolvedValue(undefined),
    buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
    crear: vi.fn().mockResolvedValue(personaCreada),
    actualizar: vi.fn().mockResolvedValue(personaCreada),
    ...overrides?.persona,
  };
  const usuario: UsuarioRepository = {
    crear: vi
      .fn()
      .mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
    buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
    buscarActivoPorId: vi.fn().mockResolvedValue(undefined),
    buscarPasswordHashPorId: vi.fn().mockResolvedValue('hash'),
    listarPorHospital: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    actualizarPasswordHash: vi.fn().mockResolvedValue(undefined),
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
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    listarPorUsuario: vi.fn().mockResolvedValue([]),
    listarPorHospital: vi.fn().mockResolvedValue([]),
    darDeBajaAsignacion: vi.fn().mockResolvedValue(undefined),
    listarAsignacionesPorIds: vi.fn().mockResolvedValue([]),
    ...overrides?.usuarioRol,
  };
  const paciente: PacienteRepository = {
    crear: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
    buscarPorUsuario: vi.fn().mockResolvedValue(undefined),
    listar: vi.fn().mockResolvedValue({ filas: [], total: 0 }),
    obtenerPorId: vi.fn().mockResolvedValue(undefined),
    crearPersonaYPaciente: vi
      .fn()
      .mockResolvedValue({ idPersona: 'persona-1' }),
    ...overrides?.paciente,
  };
  const usuarioPermiso: UsuarioPermisoRepository = {
    listarPermisosDirectosActivos: vi.fn().mockResolvedValue([]),
    ...overrides?.usuarioPermiso,
  };
  const permiso: PermisoRepository = {
    listarNombresPorRoles: vi.fn().mockResolvedValue([]),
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
    usuarioPermisoRepository: usuarioPermiso,
    permisoRepository: permiso,
    hospitalRepository: hospital,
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
    usuarioPermiso,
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
        buscarPorNumeroDocumento: vi
          .fn()
          .mockResolvedValue({ id: 'existente' }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'DOCUMENT_ALREADY_REGISTERED',
    });
    expect(persona.crear).not.toHaveBeenCalled();
    expect(usuario.crear).not.toHaveBeenCalled();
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
    expect(paciente.crear).toHaveBeenCalledWith({ personaId: 'persona-1' });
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
    expect(paciente.crear).not.toHaveBeenCalled();
  });
});

describe('authService.checkDocumento', () => {
  it('informa disponible cuando no existe una persona con ese documento', async () => {
    const { service } = buildDeps();

    await expect(service.checkDocumento(30123456)).resolves.toEqual({
      disponible: true,
    });
  });

  it('informa no disponible cuando ya existe una persona con ese documento', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi
          .fn()
          .mockResolvedValue({ id: 'existente' }),
      },
    });

    await expect(service.checkDocumento(30123456)).resolves.toEqual({
      disponible: false,
    });
  });
});

describe('authService.checkEmail', () => {
  it('informa disponible cuando no existe una persona con ese email', async () => {
    const { service } = buildDeps();

    await expect(service.checkEmail('ana@example.com')).resolves.toEqual({
      disponible: true,
    });
  });

  it('informa no disponible cuando ya existe una persona con ese email', async () => {
    const { service } = buildDeps({
      persona: {
        buscarPorEmail: vi.fn().mockResolvedValue({ id: 'existente' }),
      },
    });

    await expect(service.checkEmail('ana@example.com')).resolves.toEqual({
      disponible: false,
    });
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
  it('compone persona, roles, permisos únicos y hospitales', async () => {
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
        listarNombresPorRoles: vi
          .fn()
          .mockResolvedValue(['ver_turnos', 'ver_turnos']),
      },
      usuarioPermiso: {
        listarPermisosDirectosActivos: vi
          .fn()
          .mockResolvedValue(['ver_turnos', 'editar_perfil']),
      },
      hospital: {
        listarPorIds: vi.fn().mockResolvedValue([
          {
            id: 'hospital-1',
            nombre: 'Hospital Neuquén',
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
      },
      roles: [
        { id: 'rol-paciente', nombre: 'PACIENTE', idHospital: null },
        { id: 'rol-medico', nombre: 'MEDICO', idHospital: 'hospital-1' },
      ],
      permisos: ['ver_turnos', 'editar_perfil'],
      hospitales: [
        {
          id: 'hospital-1',
          nombre: 'Hospital Neuquén',
          roles: ['MEDICO'],
        },
      ],
    });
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
});
