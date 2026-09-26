import { and, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { rol, usuarioRol } from '../../db/schema/index.js';

export type CreateUsuarioRolInput = {
  idUsuario: string;
  idRol: string;
  idHospital: string | null;
};

export type AsignacionActiva = {
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
};

export interface UsuarioRolRepository {
  asignar(input: CreateUsuarioRolInput): Promise<void>;
  listarAsignacionesActivas(idUsuario: string): Promise<AsignacionActiva[]>;
}

export function createUsuarioRolRepository(
  executor: Executor,
): UsuarioRolRepository {
  return {
    async asignar(input) {
      await executor.insert(usuarioRol).values(input);
    },

    async listarAsignacionesActivas(idUsuario) {
      return executor
        .select({
          idRol: usuarioRol.idRol,
          rolNombre: rol.nombre,
          idHospital: usuarioRol.idHospital,
        })
        .from(usuarioRol)
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(
          and(
            eq(usuarioRol.idUsuario, idUsuario),
            isNull(usuarioRol.fechaBaja),
            isNull(rol.fechaBaja),
          ),
        );
    },
  };
}
