import { AppError } from '../../lib/http-error.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { PermisoRepository } from './permiso.repository.js';
import type { ReemplazarPermisosBody } from './permiso.schemas.js';

/** Lo que el cliente necesita para pintar la matriz. */
export type RolConPermisos = {
  id: string;
  nombre: string;
  descripcion: string | null;
  permisos: string[];
};

export type PermisoCatalogo = {
  id: string;
  nombre: string;
  descripcion: string | null;
};

export interface PermisoService {
  listarRoles(): Promise<{ items: RolConPermisos[] }>;
  listarPermisos(): Promise<{ items: PermisoCatalogo[] }>;
  reemplazarPermisosDeRol(
    idRol: string,
    body: ReemplazarPermisosBody,
  ): Promise<void>;
}

export type PermisoTransaction = <T>(
  fn: (repos: PermisoRepos) => Promise<T>,
) => Promise<T>;

export type PermisoRepos = {
  rolRepository: RolRepository;
  permisoRepository: PermisoRepository;
};

export function createPermisoService({
  permisoRepository,
  rolRepository,
  transaction,
}: {
  permisoRepository: PermisoRepository;
  rolRepository: RolRepository;
  transaction: PermisoTransaction;
}): PermisoService {
  return {
    async listarRoles() {
      return { items: await rolRepository.listarConPermisosActivos() };
    },

    async listarPermisos() {
      return { items: await permisoRepository.listarActivos() };
    },

    async reemplazarPermisosDeRol(idRol, body) {
      const rol = await rolRepository.buscarActivoPorId(idRol);
      if (!rol) {
        throw new AppError(404, 'ROL_NO_ENCONTRADO', 'El rol no existe.');
      }

      // Un id repetido no deberia hacer fallar la llamada: se deduplica y se
      // resuelve el conjunto real contra el catalogo.
      const pedidos = [...new Set(body.permisos)];
      const permisos = await permisoRepository.listarActivosPorIds(pedidos);

      if (permisos.length !== pedidos.length) {
        // O el id no existe o el permiso esta dado de baja. En los dos casos
        // guardar dejaria una matriz que no coincide con lo que ve el usuario.
        throw new AppError(
          400,
          'PERMISO_INVALIDO',
          'Alguno de los permisos no existe o está dado de baja.',
        );
      }

      await transaction(async ({ rolRepository: rolTx }) => {
        await rolTx.reemplazarPermisos(idRol, pedidos);
      });
    },
  };
}
