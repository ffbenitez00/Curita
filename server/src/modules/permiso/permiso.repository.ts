import { and, eq, inArray, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, permisoRol, rol } from '../../db/schema/index.js';
import { ordenarTexto } from '../../lib/orden.js';

export type PermisoActivo = {
  id: string;
  nombre: string;
  descripcion: string | null;
};

export interface PermisoRepository {
  /**
   * Nombres de permisos activos agrupados por rol, en una sola consulta.
   * Devuelve un `Map<idRol, string[]>`; un rol sin asignaciones no aparece.
   * Es la unica fuente de autorizacion por permiso: la sesion, el middleware y
   * el alcance de fila consumen el mismo agrupado.
   */
  listarNombresAgrupadosPorRol(
    idsRol: string[],
  ): Promise<Map<string, string[]>>;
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
    async listarNombresAgrupadosPorRol(idsRol) {
      if (idsRol.length === 0) {
        return new Map();
      }
      const rows = await executor
        .select({ idRol: permisoRol.idRol, nombre: permiso.nombre })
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
      const porRol = new Map<string, string[]>();
      for (const row of rows) {
        const lista = porRol.get(row.idRol) ?? [];
        lista.push(row.nombre);
        porRol.set(row.idRol, lista);
      }
      return porRol;
    },

    async listarActivos() {
      return executor
        .select(columnas)
        .from(permiso)
        .where(isNull(permiso.fechaBaja))
        .orderBy(ordenarTexto(permiso.nombre, 'asc'));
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
