import { describe, expect, it, vi } from 'vitest';

import { runSeedSuperAdmin } from '../src/db/seed-super-admin.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

function deps(
  overrides: {
    usuario?: Partial<UsuarioRepository>;
    usuarioRol?: Partial<UsuarioRolRepository>;
    rol?: Partial<RolRepository>;
  } = {},
) {
  const usuario = {
    buscarPorEmailConCredenciales: vi
      .fn()
      .mockResolvedValue({ id: 'u1', fechaBaja: null }),
    ...overrides.usuario,
  } as unknown as UsuarioRepository;
  const usuarioRol = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    asignar: vi.fn().mockResolvedValue(undefined),
    darDeBajaAsignacion: vi.fn().mockResolvedValue(undefined),
    ...overrides.usuarioRol,
  } as unknown as UsuarioRolRepository;
  const rol = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-super' }),
    ...overrides.rol,
  } as unknown as RolRepository;
  return { usuario, usuarioRol, rol };
}

describe('runSeedSuperAdmin', () => {
  it('asigna SUPER_ADMIN global', async () => {
    const d = deps();
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('assigned');
    expect(d.usuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: 'u1',
      idRol: 'rol-super',
      idHospital: null,
    });
  });

  it('es idempotente si ya tiene SUPER_ADMIN global (Review Focus)', async () => {
    const d = deps({
      usuarioRol: {
        listarAsignacionesActivas: vi
          .fn()
          .mockResolvedValue([
            { idRol: 'rol-super', rolNombre: 'SUPER_ADMIN', idHospital: null },
          ]),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('already-assigned');
    expect(d.usuarioRol.asignar).not.toHaveBeenCalled();
  });

  it('no escribe si el usuario no existe (Review Focus)', async () => {
    const d = deps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'nadie@curita.com', ...d }),
    ).resolves.toBe('user-not-found');
    expect(d.usuarioRol.asignar).not.toHaveBeenCalled();
  });

  it('no escribe si el usuario está dado de baja', async () => {
    const d = deps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue({
          id: 'u1',
          fechaBaja: new Date(),
        }),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'baja@curita.com', ...d }),
    ).resolves.toBe('user-not-found');
    expect(d.usuarioRol.asignar).not.toHaveBeenCalled();
  });

  it('informa si el rol SUPER_ADMIN no está sembrado', async () => {
    const d = deps({
      rol: { buscarPorNombre: vi.fn().mockResolvedValue(undefined) },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('role-not-found');
    expect(d.usuarioRol.asignar).not.toHaveBeenCalled();
  });

  it('no considera ya asignado un SUPER_ADMIN hospitalario', async () => {
    const d = deps({
      usuarioRol: {
        listarAsignacionesActivas: vi
          .fn()
          .mockResolvedValue([
            { idRol: 'r', rolNombre: 'SUPER_ADMIN', idHospital: 'h1' },
          ]),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('assigned');
    expect(d.usuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: 'u1',
      idRol: 'rol-super',
      idHospital: null,
    });
  });

  it('da de baja el PACIENTE global previo al promover', async () => {
    const d = deps({
      usuarioRol: {
        listarAsignacionesActivas: vi
          .fn()
          .mockResolvedValue([
            { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
          ]),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('assigned');
    expect(d.usuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: 'u1',
      idRol: 'rol-super',
      idHospital: null,
    });
    expect(d.usuarioRol.darDeBajaAsignacion).toHaveBeenCalledWith(
      'u1',
      'rol-paciente',
      null,
    );
  });

  it('limpia el PACIENTE global aunque ya sea SUPER_ADMIN', async () => {
    const d = deps({
      usuarioRol: {
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          { idRol: 'rol-super', rolNombre: 'SUPER_ADMIN', idHospital: null },
          { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
        ]),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('already-assigned');
    expect(d.usuarioRol.darDeBajaAsignacion).toHaveBeenCalledWith(
      'u1',
      'rol-paciente',
      null,
    );
  });

  it('no toca un PACIENTE acotado a un hospital', async () => {
    const d = deps({
      usuarioRol: {
        listarAsignacionesActivas: vi
          .fn()
          .mockResolvedValue([
            { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: 'h1' },
          ]),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('assigned');
    expect(d.usuarioRol.darDeBajaAsignacion).not.toHaveBeenCalled();
  });
});
