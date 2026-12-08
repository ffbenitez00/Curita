import { and, eq, inArray, isNull, sql } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, permisoRol, rol } from '../../db/schema/index.js';
import { ordenarTexto } from '../../lib/orden.js';

export type RolActivo = {
  id: string;
  nombre: string;
  descripcion: string | null;
};

export type RolConPermisos = RolActivo & {
  /** Nombres de los permisos activos del rol. */
  permisos: string[];
};

export interface RolRepository {
  buscarPorNombre(nombre: string): Promise<{ id: string } | undefined>;
  listarActivos(): Promise<RolActivo[]>;
  listarConPermisosActivos(): Promise<RolConPermisos[]>;
  buscarActivoPorId(id: string): Promise<{ id: string } | undefined>;
  reemplazarPermisos(idRol: string, idsPermiso: string[]): Promise<void>;
}

export function createRolRepository(executor: Executor): RolRepository {
  return {
    async buscarPorNombre(nombre) {
      const [row] = await executor
        .select({ id: rol.id })
        .from(rol)
        .where(eq(rol.nombre, nombre))
        .limit(1);
      return row;
    },

    async listarActivos() {
      return executor
        .select({
          id: rol.id,
          nombre: rol.nombre,
          descripcion: rol.descripcion,
        })
        .from(rol)
        .where(isNull(rol.fechaBaja))
        .orderBy(ordenarTexto(rol.nombre, 'asc'));
    },

    /**
     * Una sola consulta con `permiso_rol` para no hacer una consulta por rol:
     * son ocho filas y la pantalla dibuja la matriz entera de una vez.
     */
    async listarConPermisosActivos() {
      const rows = await executor
        .select({
          id: rol.id,
          nombre: rol.nombre,
          descripcion: rol.descripcion,
          permiso: permiso.nombre,
        })
        .from(rol)
        .leftJoin(
          permisoRol,
          and(eq(permisoRol.idRol, rol.id), isNull(permisoRol.fechaBaja)),
        )
        .leftJoin(
          permiso,
          and(eq(permiso.id, permisoRol.idPermiso), isNull(permiso.fechaBaja)),
        )
        .where(isNull(rol.fechaBaja))
        .orderBy(
          ordenarTexto(rol.nombre, 'asc'),
          ordenarTexto(permiso.nombre, 'asc'),
        );

      const porRol = new Map<string, RolConPermisos>();
      for (const row of rows) {
        const actual = porRol.get(row.id) ?? {
          id: row.id,
          nombre: row.nombre,
          descripcion: row.descripcion,
          permisos: [],
        };
        if (row.permiso) {
          actual.permisos.push(row.permiso);
        }
        porRol.set(row.id, actual);
      }

      return [...porRol.values()];
    },

    async buscarActivoPorId(id) {
      const [row] = await executor
        .select({ id: rol.id })
        .from(rol)
        .where(and(eq(rol.id, id), isNull(rol.fechaBaja)))
        .limit(1);
      return row;
    },

    /**
     * Reemplaza el conjunto de permisos del rol en una transaccion: da de baja
     * los que salen, restaura los que vuelven e inserta los que son nuevos.
     *
     * Es un reemplazo y no un delta a proposito: el cliente manda el conjunto
     * completo y no puede dejar el rol con permisos que nadie pidio.
     */
    async reemplazarPermisos(idRol, idsPermiso) {
      const actuales = await executor
        .select({
          idPermiso: permisoRol.idPermiso,
          fechaBaja: permisoRol.fechaBaja,
        })
        .from(permisoRol)
        .where(eq(permisoRol.idRol, idRol));

      const deseados = new Set(idsPermiso);
      const aBaja: string[] = [];
      const aRestaurar: string[] = [];

      for (const fila of actuales) {
        if (!deseados.has(fila.idPermiso)) {
          aBaja.push(fila.idPermiso);
        } else if (fila.fechaBaja) {
          // Solo se toca lo que estaba dado de baja: una fila activa que el
          // cliente sigue pidiendo no necesita un write.
          aRestaurar.push(fila.idPermiso);
        }
      }

      const yaExisten = new Set(actuales.map((fila) => fila.idPermiso));
      const nuevos = idsPermiso.filter((id) => !yaExisten.has(id));

      if (aBaja.length > 0) {
        await executor
          .update(permisoRol)
          .set({ fechaBaja: sql`now()` })
          .where(
            and(
              eq(permisoRol.idRol, idRol),
              inArray(permisoRol.idPermiso, aBaja),
            ),
          );
      }

      if (aRestaurar.length > 0) {
        await executor
          .update(permisoRol)
          .set({ fechaBaja: null, fechaActualizacion: sql`now()` })
          .where(
            and(
              eq(permisoRol.idRol, idRol),
              inArray(permisoRol.idPermiso, aRestaurar),
            ),
          );
      }

      if (nuevos.length > 0) {
        await executor
          .insert(permisoRol)
          .values(nuevos.map((idPermiso) => ({ idPermiso, idRol })));
      }
    },
  };
}
