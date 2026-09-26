import { and, eq, inArray, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, permisoRol } from '../../db/schema/index.js';

export interface PermisoRepository {
  listarNombresPorRoles(idsRol: string[]): Promise<string[]>;
}

export function createPermisoRepository(executor: Executor): PermisoRepository {
  return {
    async listarNombresPorRoles(idsRol) {
      if (idsRol.length === 0) {
        return [];
      }
      const rows = await executor
        .select({ nombre: permiso.nombre })
        .from(permisoRol)
        .innerJoin(permiso, eq(permisoRol.idPermiso, permiso.id))
        .where(
          and(
            inArray(permisoRol.idRol, idsRol),
            isNull(permisoRol.fechaBaja),
            isNull(permiso.fechaBaja),
          ),
        );
      return rows.map((row) => row.nombre);
    },
  };
}
