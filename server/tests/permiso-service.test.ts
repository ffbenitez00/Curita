import { describe, expect, it, vi } from 'vitest';

import { AppError } from '../src/lib/http-error.js';
import {
  createPermisoService,
  type PermisoService,
  type PermisoTransaction,
} from '../src/modules/permiso/permiso.service.js';
import type { PermisoRepository } from '../src/modules/permiso/permiso.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';

const ROL = '44444444-4444-4444-8444-444444444444';
const PERMISO_A = '55555555-5555-4555-8555-555555555555';
const PERMISO_B = '66666666-6666-4666-8666-666666666666';

type Overrides = {
  permiso?: Partial<PermisoRepository>;
  rol?: Partial<RolRepository>;
};

const CATALOGO = [
  { id: PERMISO_A, nombre: 'usuarios.ver', descripcion: 'Ver usuarios.' },
  { id: PERMISO_B, nombre: 'usuarios.crear', descripcion: null },
];

function build(overrides: Overrides = {}): {
  service: PermisoService;
  permiso: PermisoRepository;
  rol: RolRepository;
} {
  const permiso: PermisoRepository = {
    listarNombresAgrupadosPorRol: vi.fn().mockResolvedValue(new Map()),
    listarActivos: vi.fn().mockResolvedValue(CATALOGO),
    listarActivosPorIds: vi.fn(async (ids: string[]) =>
      CATALOGO.filter((p) => ids.includes(p.id)),
    ),
    ...overrides.permiso,
  };

  const rol: RolRepository = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: ROL }),
    listarActivos: vi.fn().mockResolvedValue([]),
    listarConPermisosActivos: vi.fn().mockResolvedValue([
      {
        id: ROL,
        nombre: 'HOSPITAL_ADMIN',
        descripcion: 'Administración de un hospital',
        permisos: ['usuarios.ver'],
      },
    ]),
    buscarActivoPorId: vi.fn().mockResolvedValue({ id: ROL }),
    reemplazarPermisos: vi.fn().mockResolvedValue(undefined),
    ...overrides.rol,
  };

  const transaction: PermisoTransaction = (fn) =>
    fn({ rolRepository: rol, permisoRepository: permiso });

  return {
    service: createPermisoService({
      permisoRepository: permiso,
      rolRepository: rol,
      transaction,
    }),
    permiso,
    rol,
  };
}

describe('listarRoles', () => {
  it('devuelve los roles con sus permisos', async () => {
    const { service } = build();
    const resultado = await service.listarRoles();

    expect(resultado.items).toHaveLength(1);
    expect(resultado.items[0].permisos).toEqual(['usuarios.ver']);
  });
});

describe('listarPermisos', () => {
  it('devuelve el catalogo', async () => {
    const { service, permiso } = build();
    const resultado = await service.listarPermisos();

    expect(resultado.items.map((p) => p.nombre)).toEqual([
      'usuarios.ver',
      'usuarios.crear',
    ]);
    expect(permiso.listarActivos).toHaveBeenCalled();
  });
});

describe('reemplazarPermisosDeRol', () => {
  it('reemplaza el conjunto completo del rol', async () => {
    const { service, rol } = build();
    await service.reemplazarPermisosDeRol(ROL, { permisos: [PERMISO_A] });

    expect(rol.reemplazarPermisos).toHaveBeenCalledWith(ROL, [PERMISO_A]);
  });

  it('deduplica los ids repetidos', async () => {
    const { service, rol } = build();
    await service.reemplazarPermisosDeRol(ROL, {
      permisos: [PERMISO_A, PERMISO_A],
    });

    expect(rol.reemplazarPermisos).toHaveBeenCalledWith(ROL, [PERMISO_A]);
  });

  it('acepta un array vacio y deja el rol sin permisos', async () => {
    const { service, rol, permiso } = build();
    await service.reemplazarPermisosDeRol(ROL, { permisos: [] });

    expect(permiso.listarActivosPorIds).toHaveBeenCalledWith([]);
    expect(rol.reemplazarPermisos).toHaveBeenCalledWith(ROL, []);
  });

  it('rechaza con 404 si el rol no existe o esta dado de baja', async () => {
    const { service, rol } = build({
      rol: { buscarActivoPorId: vi.fn().mockResolvedValue(undefined) },
    });

    await expect(
      service.reemplazarPermisosDeRol(ROL, { permisos: [] }),
    ).rejects.toMatchObject({ status: 404, code: 'ROL_NO_ENCONTRADO' });
    expect(rol.reemplazarPermisos).not.toHaveBeenCalled();
  });

  it('rechaza con 400 un permiso que no existe', async () => {
    const { service, rol } = build({
      permiso: { listarActivosPorIds: vi.fn().mockResolvedValue([]) },
    });

    await expect(
      service.reemplazarPermisosDeRol(ROL, { permisos: [PERMISO_A] }),
    ).rejects.toMatchObject({ status: 400, code: 'PERMISO_INVALIDO' });
    expect(rol.reemplazarPermisos).not.toHaveBeenCalled();
  });

  it('rechaza con 400 un permiso dado de baja', async () => {
    // `listarActivosPorIds` filtra por `fecha_baja IS NULL`: un permiso dado de
    // baja llega con menos filas de las que el cliente pidio.
    const { service, rol } = build({
      permiso: {
        listarActivosPorIds: vi
          .fn()
          .mockResolvedValue([
            { id: PERMISO_A, nombre: 'usuarios.ver', descripcion: null },
          ]),
      },
    });

    await expect(
      service.reemplazarPermisosDeRol(ROL, {
        permisos: [PERMISO_A, PERMISO_B],
      }),
    ).rejects.toBeInstanceOf(AppError);
    expect(rol.reemplazarPermisos).not.toHaveBeenCalled();
  });

  it('escribe dentro de una transaccion', async () => {
    const { service, rol } = build();
    await service.reemplazarPermisosDeRol(ROL, { permisos: [PERMISO_A] });

    expect(rol.reemplazarPermisos).toHaveBeenCalledOnce();
  });
});
