import { describe, expect, it, vi } from 'vitest';

import {
  createAuthService,
  type AuthDependencies,
  type RepositoryContext,
} from '../src/modules/auth/auth.service.js';
import type { PacienteRepository } from '../src/modules/paciente/paciente.repository.js';
import type {
  PersonaCreada,
  PersonaRepository,
} from '../src/modules/persona/persona.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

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
    crear: vi.fn().mockResolvedValue(personaCreada),
    ...overrides?.persona,
  };
  const usuario: UsuarioRepository = {
    crear: vi
      .fn()
      .mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
    ...overrides?.usuario,
  };
  const rol: RolRepository = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-paciente' }),
    ...overrides?.rol,
  };
  const usuarioRol: UsuarioRolRepository = {
    asignar: vi.fn().mockResolvedValue(undefined),
    ...overrides?.usuarioRol,
  };
  const paciente: PacienteRepository = {
    crear: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
    ...overrides?.paciente,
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
  };
  const deps: AuthDependencies = {
    transaction,
    hasher,
    personaRepository: persona,
  };
  const service = createAuthService(deps);
  return { service, persona, usuario, rol, usuarioRol, paciente, hasher };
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
