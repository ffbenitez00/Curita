import { describe, expect, it, vi } from 'vitest';

import type { ActorHospital } from '../src/lib/auth-context.js';
import type { PasswordHasher } from '../src/lib/password.js';
import type { HospitalRepository } from '../src/modules/hospital/hospital.repository.js';
import type { PersonaRepository } from '../src/modules/persona/persona.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';
import type {
  AsignacionUsuario,
  UsuarioRolRepository,
} from '../src/modules/usuario/usuarioRol.repository.js';
import {
  createUsuarioService,
  type UsuarioService,
} from '../src/modules/usuario/usuario.service.js';
import type { TransactionRunner } from '../src/modules/usuario/usuario.dependencies.js';

const HOSPITAL = '11111111-1111-4111-8111-111111111111';
const OTRO_HOSPITAL = '55555555-5555-4555-8555-555555555555';
const PERSONA = '22222222-2222-4222-8222-222222222222';
const USUARIO = '33333333-3333-4333-8333-333333333333';
const ACTOR_ID = '44444444-4444-4444-8444-444444444444';

const ACTOR: ActorHospital = {
  usuarioId: ACTOR_ID,
  idPersona: null,
  roles: ['HOSPITAL_ADMIN'],
  rolesGlobal: [],
  idHospitalActivo: HOSPITAL,
};

const SUPER_ADMIN: ActorHospital = {
  usuarioId: ACTOR_ID,
  idPersona: null,
  roles: ['SUPER_ADMIN'],
  rolesGlobal: ['SUPER_ADMIN'],
  idHospitalActivo: null,
};

const PERSONA_FICHA = {
  id: PERSONA,
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: 30123456,
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino' as const,
  telefono: '+54 11 5555 1234',
  email: 'ana@example.com',
  domicilio: 'Av. Siempre Viva 742',
};

const INPUT = {
  persona: {
    nombre: 'Ana',
    apellido: 'Pérez',
    numeroDocumento: '30123456',
    fechaNacimiento: '1990-05-14',
    sexo: 'Femenino' as const,
    telefono: '+54 11 5555 1234',
    email: 'ana@example.com',
    domicilio: 'Av. Siempre Viva 742',
  },
  password: 'secreto123',
  rolInicial: { rol: 'RECEPCIONISTA' as const },
};

const USUARIO_ACTIVO = {
  id: USUARIO,
  personaId: PERSONA,
  nombre: 'Ana',
  apellido: 'Pérez',
  email: 'ana@example.com',
  numeroDocumento: 30123456,
  sexo: 'Femenino' as const,
  fechaNacimiento: '1990-05-14',
  mustChangePassword: false,
};

const ASIGNACION: AsignacionUsuario = {
  id: 'asignacion-1',
  idUsuario: USUARIO,
  idRol: 'rol-recepcionista',
  rolNombre: 'RECEPCIONISTA',
  idHospital: HOSPITAL,
  hospitalNombre: 'Hospital Central',
  fechaAlta: new Date('2025-01-01'),
  fechaBaja: null,
  asignadoPor: null,
  revocadoPor: null,
};

function buildDeps(
  overrides: {
    persona?: Partial<PersonaRepository>;
    usuario?: Partial<UsuarioRepository>;
    usuarioRol?: Partial<UsuarioRolRepository>;
    rol?: Partial<RolRepository>;
    hospital?: Partial<HospitalRepository>;
    hasher?: Partial<PasswordHasher>;
  } = {},
) {
  const persona: PersonaRepository = {
    buscarPorNumeroDocumento: vi.fn().mockResolvedValue(undefined),
    buscarPorEmail: vi.fn().mockResolvedValue(undefined),
    buscarPorEmailExcluyendo: vi.fn().mockResolvedValue(undefined),
    crear: vi.fn().mockResolvedValue(PERSONA_FICHA),
    obtenerPorId: vi.fn().mockResolvedValue(PERSONA_FICHA),
    actualizar: vi.fn().mockResolvedValue(PERSONA_FICHA),
    ...overrides.persona,
  };

  const usuario: UsuarioRepository = {
    crear: vi.fn().mockResolvedValue({ id: USUARIO, personaId: PERSONA }),
    buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
    buscarActivoPorId: vi.fn().mockResolvedValue(undefined),
    buscarPorId: vi.fn().mockResolvedValue(undefined),
    buscarPorPersona: vi.fn().mockResolvedValue(undefined),
    buscarPasswordHashPorId: vi.fn().mockResolvedValue(undefined),
    listar: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      pagina: 1,
      porPagina: 20,
      totalPaginas: 0,
    }),
    listarPorHospital: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      pagina: 1,
      porPagina: 20,
      totalPaginas: 0,
    }),
    actualizarPasswordHash: vi.fn().mockResolvedValue(undefined),
    resetearPassword: vi.fn().mockResolvedValue(undefined),
    darDeBaja: vi.fn().mockResolvedValue(undefined),
    reactivar: vi.fn().mockResolvedValue(undefined),
    ...overrides.usuario,
  };

  const usuarioRol: UsuarioRolRepository = {
    asignar: vi.fn().mockResolvedValue(undefined),
    crearAsignacion: vi.fn().mockResolvedValue(undefined),
    listarAsignacionesActivas: vi.fn().mockResolvedValue([
      {
        idRol: ASIGNACION.idRol,
        rolNombre: ASIGNACION.rolNombre,
        idHospital: HOSPITAL,
      },
    ]),
    listarTodasPorUsuario: vi.fn().mockResolvedValue([ASIGNACION]),
    listarActivasDeUsuarios: vi.fn().mockResolvedValue([ASIGNACION]),
    buscarAsignacionPorId: vi.fn().mockResolvedValue(ASIGNACION),
    buscarAsignacionActivaPorRol: vi.fn().mockResolvedValue(undefined),
    revocarAsignacion: vi.fn().mockResolvedValue(undefined),
    contarAsignacionesActivas: vi.fn().mockResolvedValue(2),
    listarPorUsuario: vi.fn().mockResolvedValue([]),
    listarPorHospital: vi.fn().mockResolvedValue([]),
    darDeBajaAsignacion: vi.fn().mockResolvedValue(undefined),
    listarAsignacionesPorIds: vi.fn().mockResolvedValue([]),
    ...overrides.usuarioRol,
  };

  const rol = {
    buscarPorNombre: vi.fn().mockResolvedValue({
      id: 'rol-recepcionista',
      nombre: 'RECEPCIONISTA',
    }),
    ...overrides.rol,
  } as unknown as RolRepository;

  const hospital = {
    existeActivo: vi.fn().mockResolvedValue(true),
    ...overrides.hospital,
  } as unknown as HospitalRepository;

  const txPersona = {
    crear: vi.fn().mockResolvedValue(PERSONA_FICHA),
    actualizar: vi.fn().mockResolvedValue(PERSONA_FICHA),
  };
  const txUsuario = {
    crear: vi.fn().mockResolvedValue({ id: USUARIO, personaId: PERSONA }),
  };
  const txRol = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-recepcionista' }),
  };
  const txUsuarioRol = {
    asignar: vi.fn().mockResolvedValue(undefined),
    crearAsignacion: vi.fn().mockResolvedValue(undefined),
  };
  const txPaciente = {
    asegurarActivo: vi.fn().mockResolvedValue({ personaId: PERSONA }),
  };
  const txProfesional = {
    registrarSubtipo: vi.fn().mockResolvedValue(undefined),
  };

  const transaction = vi.fn(
    async (fn: (repos: Record<string, unknown>) => Promise<unknown>) =>
      fn({
        persona: txPersona,
        usuario: txUsuario,
        rol: txRol,
        usuarioRol: txUsuarioRol,
        paciente: txPaciente,
        profesional: txProfesional,
        tx: {},
      }),
  ) as unknown as TransactionRunner;

  const hasher: PasswordHasher = {
    hash: vi.fn().mockResolvedValue('hash'),
    verify: vi.fn().mockResolvedValue(true),
    ...overrides.hasher,
  };

  const service: UsuarioService = createUsuarioService({
    transaction,
    repository: usuario,
    usuarioRolRepository: usuarioRol,
    personaRepository: persona,
    rolRepository: rol,
    hospitalRepository: hospital,
    hasher,
  });

  return {
    service,
    persona,
    usuario,
    usuarioRol,
    rol,
    hospital,
    hasher,
    transaction,
    txPersona,
    txUsuario,
    txRol,
    txUsuarioRol,
    txPaciente,
  };
}

describe('createUsuarioService.crear (deteccion de DNI)', () => {
  it('409 USUARIO_INACTIVO_DETECTADO con el idUsuario en details', async () => {
    const { service, persona, transaction } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue({ id: PERSONA }),
      },
      usuario: {
        buscarPorPersona: vi.fn().mockResolvedValue({
          id: USUARIO,
          fechaBaja: new Date('2025-01-01'),
          nombre: 'Ana',
          apellido: 'Pérez',
        }),
      },
    });

    await expect(service.crear(ACTOR, INPUT)).rejects.toMatchObject({
      status: 409,
      code: 'USUARIO_INACTIVO_DETECTADO',
      details: expect.arrayContaining([
        { field: 'idUsuario', message: USUARIO },
      ]),
    });
    expect(persona.buscarPorNumeroDocumento).toHaveBeenCalledWith(30123456);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('409 DOCUMENTO_DUPLICADO cuando el usuario esta activo', async () => {
    const { service, usuario } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue({ id: PERSONA }),
      },
      usuario: {
        buscarPorPersona: vi.fn().mockResolvedValue({
          id: USUARIO,
          fechaBaja: null,
          nombre: 'Ana',
          apellido: 'Pérez',
        }),
      },
    });

    await expect(service.crear(ACTOR, INPUT)).rejects.toMatchObject({
      status: 409,
      code: 'DOCUMENTO_DUPLICADO',
    });
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('409 PERSONA_SIN_USUARIO si la persona no tiene cuenta', async () => {
    const { service, transaction } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue({ id: PERSONA }),
      },
    });

    await expect(service.crear(ACTOR, INPUT)).rejects.toMatchObject({
      status: 409,
      code: 'PERSONA_SIN_USUARIO',
      details: expect.arrayContaining([
        { field: 'idPersona', message: PERSONA },
      ]),
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('vincula el usuario a la persona existente con reutilizarPersona', async () => {
    const { service, transaction, txPersona, txUsuario, txUsuarioRol } =
      buildDeps({
        persona: {
          buscarPorNumeroDocumento: vi.fn().mockResolvedValue({ id: PERSONA }),
        },
      });

    await expect(
      service.crear(ACTOR, { ...INPUT, reutilizarPersona: true }),
    ).resolves.toEqual({ id: USUARIO, personaId: PERSONA });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(txPersona.actualizar).toHaveBeenCalledWith(
      PERSONA,
      expect.objectContaining({ nombre: 'Ana', sexo: 'Femenino' }),
    );
    expect(txPersona.crear).not.toHaveBeenCalled();
    expect(txUsuario.crear).toHaveBeenCalledWith({
      personaId: PERSONA,
      passwordHash: 'hash',
    });
    expect(txUsuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-recepcionista',
      idHospital: HOSPITAL,
      idAsignadoPor: ACTOR_ID,
    });
  });

  it('HOSPITAL_ADMIN no puede crear una cuenta sin rol inicial', async () => {
    const { service } = buildDeps();

    await expect(
      service.crear(ACTOR, { ...INPUT, rolInicial: undefined }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'ROL_INICIAL_REQUERIDO',
    });
  });

  it('HOSPITAL_ADMIN no puede asignar SUPER_ADMIN', async () => {
    const { service } = buildDeps();

    await expect(
      service.crear(ACTOR, {
        ...INPUT,
        rolInicial: { rol: 'SUPER_ADMIN' },
      }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ROL_JERARQUIA_INSUFICIENTE',
    });
  });

  it('SUPER_ADMIN puede asignar SUPER_ADMIN sin hospital', async () => {
    const { service, txUsuarioRol } = buildDeps({
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-super-admin',
          nombre: 'SUPER_ADMIN',
        }),
      },
    });

    await expect(
      service.crear(SUPER_ADMIN, {
        ...INPUT,
        rolInicial: { rol: 'SUPER_ADMIN' },
      }),
    ).resolves.toEqual({ id: USUARIO, personaId: PERSONA });

    expect(txUsuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-super-admin',
      idHospital: null,
      idAsignadoPor: ACTOR_ID,
    });
  });

  it('SUPER_ADMIN no puede asignar un rol hospitalario sin hospital', async () => {
    const { service } = buildDeps();

    await expect(
      service.crear(SUPER_ADMIN, {
        ...INPUT,
        rolInicial: { rol: 'RECEPCIONISTA' },
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'HOSPITAL_REQUERIDO',
    });
  });

  it('HOSPITAL_ADMIN puede asignar PACIENTE global', async () => {
    const { service, txPaciente, txUsuarioRol } = buildDeps({
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-paciente',
          nombre: 'PACIENTE',
        }),
      },
    });

    await expect(
      service.crear(ACTOR, {
        ...INPUT,
        rolInicial: { rol: 'PACIENTE' },
      }),
    ).resolves.toEqual({ id: USUARIO, personaId: PERSONA });

    expect(txUsuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-paciente',
      idHospital: null,
      idAsignadoPor: ACTOR_ID,
    });
    expect(txPaciente.asegurarActivo).toHaveBeenCalledWith(PERSONA);
  });

  it('SUPER_ADMIN asigna PACIENTE global y asegura la ficha de paciente', async () => {
    const { service, txPaciente, txUsuarioRol } = buildDeps({
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-paciente',
          nombre: 'PACIENTE',
        }),
      },
    });

    await expect(
      service.crear(SUPER_ADMIN, {
        ...INPUT,
        rolInicial: { rol: 'PACIENTE' },
      }),
    ).resolves.toEqual({ id: USUARIO, personaId: PERSONA });

    expect(txUsuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-paciente',
      idHospital: null,
      idAsignadoPor: ACTOR_ID,
    });
    expect(txPaciente.asegurarActivo).toHaveBeenCalledWith(PERSONA);
  });

  it('SUPER_ADMIN no puede asociar PACIENTE a un hospital', async () => {
    const { service } = buildDeps({
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-paciente',
          nombre: 'PACIENTE',
        }),
      },
    });

    await expect(
      service.crear(SUPER_ADMIN, {
        ...INPUT,
        rolInicial: { rol: 'PACIENTE', idHospital: HOSPITAL },
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'ROL_GLOBAL_CON_HOSPITAL',
    });
  });
});

describe('createUsuarioService.agregarRol', () => {
  it('HOSPITAL_ADMIN no puede asignar un rol en otro hospital', async () => {
    const { service } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO) },
    });

    await expect(
      service.agregarRol(ACTOR, USUARIO, {
        rol: 'RECEPCIONISTA',
        idHospital: OTRO_HOSPITAL,
      }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'HOSPITAL_NO_PERMITIDO',
    });
  });

  it('HOSPITAL_ADMIN no puede tocar un usuario de otro hospital', async () => {
    const { service } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO) },
      usuarioRol: {
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          {
            idRol: 'rol-medico',
            rolNombre: 'MEDICO',
            idHospital: OTRO_HOSPITAL,
          },
        ]),
      },
    });

    await expect(
      service.agregarRol(ACTOR, USUARIO, { rol: 'RECEPCIONISTA' }),
    ).rejects.toMatchObject({
      status: 403,
      code: 'USUARIO_FUERA_DE_ALCANCE',
    });
  });

  it('HOSPITAL_ADMIN puede agregar PACIENTE y asegura la ficha', async () => {
    const { service, transaction, txPaciente, txUsuarioRol } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO) },
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-paciente',
          nombre: 'PACIENTE',
        }),
      },
    });

    await expect(
      service.agregarRol(ACTOR, USUARIO, { rol: 'PACIENTE' }),
    ).resolves.toBeUndefined();

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(txPaciente.asegurarActivo).toHaveBeenCalledWith(PERSONA);
    expect(txUsuarioRol.crearAsignacion).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-paciente',
      idHospital: null,
      idAsignadoPor: ACTOR_ID,
    });
  });

  it('SUPER_ADMIN agrega PACIENTE global y asegura la ficha en la misma transaccion', async () => {
    const { service, transaction, txPaciente, txUsuarioRol } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO) },
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-paciente',
          nombre: 'PACIENTE',
        }),
      },
    });

    await expect(
      service.agregarRol(SUPER_ADMIN, USUARIO, { rol: 'PACIENTE' }),
    ).resolves.toBeUndefined();

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(txPaciente.asegurarActivo).toHaveBeenCalledWith(PERSONA);
    expect(txUsuarioRol.crearAsignacion).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-paciente',
      idHospital: null,
      idAsignadoPor: ACTOR_ID,
    });
  });

  it('SUPER_ADMIN no puede asociar PACIENTE a un hospital', async () => {
    const { service } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO) },
      rol: {
        buscarPorNombre: vi.fn().mockResolvedValue({
          id: 'rol-paciente',
          nombre: 'PACIENTE',
        }),
      },
    });

    await expect(
      service.agregarRol(SUPER_ADMIN, USUARIO, {
        rol: 'PACIENTE',
        idHospital: HOSPITAL,
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'ROL_GLOBAL_CON_HOSPITAL',
    });
  });

  it('los roles hospitalarios siguen usando el repositorio no transaccional', async () => {
    const { service, transaction, txPaciente, usuarioRol } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(USUARIO_ACTIVO) },
    });

    await service.agregarRol(ACTOR, USUARIO, { rol: 'RECEPCIONISTA' });

    expect(transaction).not.toHaveBeenCalled();
    expect(txPaciente.asegurarActivo).not.toHaveBeenCalled();
    expect(usuarioRol.crearAsignacion).toHaveBeenCalledWith({
      idUsuario: USUARIO,
      idRol: 'rol-recepcionista',
      idHospital: HOSPITAL,
      idAsignadoPor: ACTOR_ID,
    });
  });
});

describe('createUsuarioService.quitarRol', () => {
  it('no permite dejar la cuenta sin ninguna asignacion activa', async () => {
    const { service } = buildDeps({
      usuarioRol: {
        contarAsignacionesActivas: vi.fn().mockResolvedValue(1),
      },
    });

    await expect(
      service.quitarRol(ACTOR, USUARIO, ASIGNACION.id),
    ).rejects.toMatchObject({
      status: 422,
      code: 'ULTIMO_ROL',
    });
  });

  it('HOSPITAL_ADMIN no puede revocar una asignacion de otro hospital', async () => {
    const { service } = buildDeps({
      usuarioRol: {
        buscarAsignacionPorId: vi.fn().mockResolvedValue({
          ...ASIGNACION,
          idHospital: OTRO_HOSPITAL,
        }),
      },
    });

    await expect(
      service.quitarRol(ACTOR, USUARIO, ASIGNACION.id),
    ).rejects.toMatchObject({
      status: 403,
      code: 'ASIGNACION_FUERA_DE_ALCANCE',
    });
  });

  it('HOSPITAL_ADMIN puede revocar PACIENTE de un usuario de su hospital', async () => {
    const { service, usuarioRol } = buildDeps({
      usuarioRol: {
        buscarAsignacionPorId: vi.fn().mockResolvedValue({
          ...ASIGNACION,
          idRol: 'rol-paciente',
          rolNombre: 'PACIENTE',
          idHospital: null,
          hospitalNombre: null,
        }),
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          {
            idRol: ASIGNACION.idRol,
            rolNombre: 'RECEPCIONISTA',
            idHospital: HOSPITAL,
          },
          { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
        ]),
      },
    });

    await expect(
      service.quitarRol(ACTOR, USUARIO, ASIGNACION.id),
    ).resolves.toBeUndefined();

    expect(usuarioRol.revocarAsignacion).toHaveBeenCalledWith(
      ASIGNACION.id,
      ACTOR_ID,
    );
  });
});

describe('createUsuarioService.actualizar', () => {
  it('propaga sexo y fechaNacimiento a la persona', async () => {
    const { service, persona } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: USUARIO,
          personaId: PERSONA,
          nombre: 'Ana',
          apellido: 'Pérez',
          email: null,
          numeroDocumento: 30123456,
          sexo: 'Femenino',
          fechaNacimiento: '1990-05-14',
          mustChangePassword: false,
        }),
      },
    });

    await service.actualizar(ACTOR, USUARIO, {
      persona: { sexo: 'Otro', fechaNacimiento: null },
    });

    expect(persona.actualizar).toHaveBeenCalledWith(PERSONA, {
      sexo: 'Otro',
      fechaNacimiento: null,
    });
  });
});

describe('createUsuarioService.resetearPassword', () => {
  it('hashea la temporal y la guarda como reset', async () => {
    const { service, usuario, hasher } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: USUARIO,
          personaId: PERSONA,
          nombre: 'Ana',
          apellido: 'Pérez',
          email: null,
          numeroDocumento: 30123456,
          sexo: 'Femenino',
          fechaNacimiento: '1990-05-14',
          mustChangePassword: false,
        }),
      },
      hasher: { hash: vi.fn().mockResolvedValue('hash-temporal') },
    });

    await service.resetearPassword(ACTOR, USUARIO, { password: 'temporal' });

    expect(hasher.hash).toHaveBeenCalledWith('temporal');
    expect(usuario.resetearPassword).toHaveBeenCalledWith(
      USUARIO,
      'hash-temporal',
    );
  });

  it('404 si el usuario no existe', async () => {
    const { service, usuario } = buildDeps();

    await expect(
      service.resetearPassword(ACTOR, USUARIO, { password: 'temporal' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'USUARIO_NO_ENCONTRADO',
    });
    expect(usuario.resetearPassword).not.toHaveBeenCalled();
  });
});

describe('createUsuarioService.darDeBaja', () => {
  it('HOSPITAL_ADMIN no puede deshabilitar cuentas', async () => {
    const { service } = buildDeps();

    await expect(service.darDeBaja(ACTOR, USUARIO)).rejects.toMatchObject({
      status: 403,
      code: 'SOLO_SUPER_ADMIN',
    });
  });
});
