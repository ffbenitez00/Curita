import { and, eq, inArray, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, permisoRol, rol } from '../../db/schema/index.js';

export type PermisoActivo = {
  id: string;
  nombre: string;
  descripcion: string | null;
};

export interface PermisoRepository {
  listarNombresPorRoles(idsRol: string[]): Promise<string[]>;
  listarActivos(): Promise<PermisoActivo[]>;
  listarActivosPorIds(ids: string[]): Promise<PermisoActivo[]>;
}

const columnas = {
  id: permiso.id,
  nombre: permiso.nombre,
  descripcion: permiso.descripcion,
};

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
        .innerJoin(rol, eq(permisoRol.idRol, rol.id))
        .where(
          and(
            inArray(permisoRol.idRol, idsRol),
            isNull(permisoRol.fechaBaja),
            isNull(permiso.fechaBaja),
            isNull(rol.fechaBaja),
          ),
        );
      return rows.map((row) => row.nombre);
    },

    async listarActivos() {
      return executor
        .select(columnas)
        .from(permiso)
        .where(isNull(permiso.fechaBaja))
        .orderBy(permiso.nombre);
    },

    /**
     * Resuelve los ids que se van a guardar en `permiso_rol`. Filtra por
     * `fecha_baja IS NULL` para que un permiso dado de baja no pueda volver a
     * asignarse por una llamada vieja del cliente.
     */
    async listarActivosPorIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      return executor
        .select(columnas)
        .from(permiso)
        .where(and(inArray(permiso.id, ids), isNull(permiso.fechaBaja)));
    },
  };
}
