import { and, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, usuarioPermiso } from '../../db/schema/index.js';

export interface UsuarioPermisoRepository {
  listarPermisosDirectosActivos(idUsuario: string): Promise<string[]>;
}

export function createUsuarioPermisoRepository(
  executor: Executor,
): UsuarioPermisoRepository {
  return {
    async listarPermisosDirectosActivos(idUsuario) {
      const rows = await executor
        .select({ nombre: permiso.nombre })
        .from(usuarioPermiso)
        .innerJoin(permiso, eq(usuarioPermiso.idPermiso, permiso.id))
        .where(
          and(
            eq(usuarioPermiso.idUsuario, idUsuario),
            isNull(usuarioPermiso.fechaBaja),
            isNull(permiso.fechaBaja),
          ),
        );
      return rows.map((row) => row.nombre);
    },
  };
}
