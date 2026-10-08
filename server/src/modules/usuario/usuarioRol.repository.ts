import { and, eq, isNull, inArray } from 'drizzle-orm';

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

export type UsuarioRolAsignacion = {
  id: string;
  idUsuario: string;
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
  fechaBaja: Date | null;
};

export interface UsuarioRolRepository {
  asignar(input: CreateUsuarioRolInput): Promise<void>;
  listarAsignacionesActivas(idUsuario: string): Promise<AsignacionActiva[]>;
  listarPorUsuario(idUsuario: string): Promise<UsuarioRolAsignacion[]>;
  listarPorHospital(idHospital: string): Promise<UsuarioRolAsignacion[]>;
  darDeBajaAsignacion(
    idUsuario: string,
    idRol: string,
    idHospital: string | null,
  ): Promise<void>;
  listarAsignacionesPorIds(ids: string[]): Promise<UsuarioRolAsignacion[]>;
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

    async listarPorUsuario(idUsuario) {
      return executor
        .select({
          id: usuarioRol.id,
          idUsuario: usuarioRol.idUsuario,
          idRol: usuarioRol.idRol,
          rolNombre: rol.nombre,
          idHospital: usuarioRol.idHospital,
          fechaBaja: usuarioRol.fechaBaja,
        })
        .from(usuarioRol)
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(eq(usuarioRol.idUsuario, idUsuario));
    },

    async listarPorHospital(idHospital) {
      return executor
        .select({
          id: usuarioRol.id,
          idUsuario: usuarioRol.idUsuario,
          idRol: usuarioRol.idRol,
          rolNombre: rol.nombre,
          idHospital: usuarioRol.idHospital,
          fechaBaja: usuarioRol.fechaBaja,
        })
        .from(usuarioRol)
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(
          and(
            eq(usuarioRol.idHospital, idHospital),
            isNull(usuarioRol.fechaBaja),
            isNull(rol.fechaBaja),
          ),
        );
    },

    async darDeBajaAsignacion(idUsuario, idRol, idHospital) {
      await executor
        .update(usuarioRol)
        .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
        .where(
          and(
            eq(usuarioRol.idUsuario, idUsuario),
            eq(usuarioRol.idRol, idRol),
            idHospital
              ? eq(usuarioRol.idHospital, idHospital)
              : isNull(usuarioRol.idHospital),
          ),
        );
    },

    async listarAsignacionesPorIds(ids) {
      if (ids.length === 0) return [];
      return executor
        .select({
          id: usuarioRol.id,
          idUsuario: usuarioRol.idUsuario,
          idRol: usuarioRol.idRol,
          rolNombre: rol.nombre,
          idHospital: usuarioRol.idHospital,
          fechaBaja: usuarioRol.fechaBaja,
        })
        .from(usuarioRol)
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(inArray(usuarioRol.id, ids));
    },
  };
}
