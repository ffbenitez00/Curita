import { and, asc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import type { Executor } from '../../db.js';
import {
  hospital,
  persona,
  rol,
  usuario,
  usuarioRol,
} from '../../db/schema/index.js';

export type CreateUsuarioRolInput = {
  idUsuario: string;
  idRol: string;
  idHospital: string | null;
  /** Usuario que otorga la autorizacion. */
  idAsignadoPor?: string | null;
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

export type PersonaResumen = {
  id: string;
  nombre: string;
  apellido: string;
};

export type AsignacionUsuario = {
  id: string;
  idUsuario: string;
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
  fechaAlta: Date;
  fechaBaja: Date | null;
  asignadoPor: PersonaResumen | null;
  revocadoPor: PersonaResumen | null;
};

export interface UsuarioRolRepository {
  /** Alta simple usada por auth/seed. */
  asignar(input: CreateUsuarioRolInput): Promise<void>;
  crearAsignacion(input: CreateUsuarioRolInput): Promise<void>;
  listarAsignacionesActivas(idUsuario: string): Promise<AsignacionActiva[]>;
  listarTodasPorUsuario(idUsuario: string): Promise<AsignacionUsuario[]>;
  listarActivasDeUsuarios(ids: string[]): Promise<AsignacionUsuario[]>;
  buscarAsignacionPorId(id: string): Promise<AsignacionUsuario | undefined>;
  /** Asignación activa del mismo rol y ámbito: base de la regla de antigüedad. */
  buscarAsignacionActivaPorRol(
    idUsuario: string,
    idRol: string,
    idHospital: string | null,
  ): Promise<AsignacionUsuario | undefined>;
  revocarAsignacion(id: string, idRevocadoPor: string): Promise<void>;
  contarAsignacionesActivas(idUsuario: string): Promise<number>;
  listarPorUsuario(idUsuario: string): Promise<UsuarioRolAsignacion[]>;
  listarPorHospital(idHospital: string): Promise<UsuarioRolAsignacion[]>;
  darDeBajaAsignacion(
    idUsuario: string,
    idRol: string,
    idHospital: string | null,
  ): Promise<void>;
  listarAsignacionesPorIds(ids: string[]): Promise<UsuarioRolAsignacion[]>;
}

const asignador = alias(usuario, 'asignador');
const revocador = alias(usuario, 'revocador');
const personaAsignador = alias(persona, 'persona_asignador');
const personaRevocador = alias(persona, 'persona_revocador');

const columnasAsignacion = {
  id: usuarioRol.id,
  idUsuario: usuarioRol.idUsuario,
  idRol: usuarioRol.idRol,
  rolNombre: rol.nombre,
  idHospital: usuarioRol.idHospital,
  hospitalNombre: hospital.nombre,
  fechaAlta: usuarioRol.fechaAlta,
  fechaBaja: usuarioRol.fechaBaja,
  asignadoPorId: asignador.id,
  asignadoPorNombre: personaAsignador.nombre,
  asignadoPorApellido: personaAsignador.apellido,
  revocadoPorId: revocador.id,
  revocadoPorNombre: personaRevocador.nombre,
  revocadoPorApellido: personaRevocador.apellido,
};

type FilaAsignacion = {
  id: string;
  idUsuario: string;
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
  fechaAlta: Date;
  fechaBaja: Date | null;
  asignadoPorId: string | null;
  asignadoPorNombre: string | null;
  asignadoPorApellido: string | null;
  revocadoPorId: string | null;
  revocadoPorNombre: string | null;
  revocadoPorApellido: string | null;
};

function armarAsignacion(fila: FilaAsignacion): AsignacionUsuario {
  return {
    id: fila.id,
    idUsuario: fila.idUsuario,
    idRol: fila.idRol,
    rolNombre: fila.rolNombre,
    idHospital: fila.idHospital,
    hospitalNombre: fila.hospitalNombre,
    fechaAlta: fila.fechaAlta,
    fechaBaja: fila.fechaBaja,
    asignadoPor: fila.asignadoPorId
      ? {
          id: fila.asignadoPorId,
          nombre: fila.asignadoPorNombre ?? '',
          apellido: fila.asignadoPorApellido ?? '',
        }
      : null,
    revocadoPor: fila.revocadoPorId
      ? {
          id: fila.revocadoPorId,
          nombre: fila.revocadoPorNombre ?? '',
          apellido: fila.revocadoPorApellido ?? '',
        }
      : null,
  };
}

export function createUsuarioRolRepository(
  executor: Executor,
): UsuarioRolRepository {
  function consultaBase() {
    return executor
      .select(columnasAsignacion)
      .from(usuarioRol)
      .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
      .leftJoin(hospital, eq(usuarioRol.idHospital, hospital.id))
      .leftJoin(asignador, eq(usuarioRol.idAsignadoPor, asignador.id))
      .leftJoin(personaAsignador, eq(asignador.idPersona, personaAsignador.id))
      .leftJoin(revocador, eq(usuarioRol.idRevocadoPor, revocador.id))
      .leftJoin(personaRevocador, eq(revocador.idPersona, personaRevocador.id));
  }

  return {
    async asignar(input) {
      await executor.insert(usuarioRol).values(input);
    },

    async crearAsignacion(input) {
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

    async listarTodasPorUsuario(idUsuario) {
      const filas = await consultaBase()
        .where(eq(usuarioRol.idUsuario, idUsuario))
        .orderBy(asc(usuarioRol.fechaAlta));
      return filas.map(armarAsignacion);
    },

    async listarActivasDeUsuarios(ids) {
      if (ids.length === 0) {
        return [];
      }
      const filas = await consultaBase()
        .where(
          and(
            inArray(usuarioRol.idUsuario, ids),
            isNull(usuarioRol.fechaBaja),
            isNull(rol.fechaBaja),
          ),
        )
        .orderBy(asc(usuarioRol.fechaAlta));
      return filas.map(armarAsignacion);
    },

    async buscarAsignacionPorId(id) {
      const [fila] = await consultaBase().where(eq(usuarioRol.id, id)).limit(1);
      return fila ? armarAsignacion(fila) : undefined;
    },

    async buscarAsignacionActivaPorRol(idUsuario, idRol, idHospital) {
      const condiciones = [
        eq(usuarioRol.idUsuario, idUsuario),
        eq(usuarioRol.idRol, idRol),
        isNull(usuarioRol.fechaBaja),
        isNull(rol.fechaBaja),
      ];
      condiciones.push(
        idHospital === null
          ? isNull(usuarioRol.idHospital)
          : eq(usuarioRol.idHospital, idHospital),
      );

      const [fila] = await consultaBase()
        .where(and(...condiciones))
        .limit(1);
      return fila ? armarAsignacion(fila) : undefined;
    },

    async revocarAsignacion(id, idRevocadoPor) {
      await executor
        .update(usuarioRol)
        .set({
          fechaBaja: new Date(),
          fechaActualizacion: new Date(),
          idRevocadoPor,
        })
        .where(and(eq(usuarioRol.id, id), isNull(usuarioRol.fechaBaja)));
    },

    async contarAsignacionesActivas(idUsuario) {
      const [fila] = await executor
        .select({ count: sql<number>`count(*)` })
        .from(usuarioRol)
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(
          and(
            eq(usuarioRol.idUsuario, idUsuario),
            isNull(usuarioRol.fechaBaja),
            isNull(rol.fechaBaja),
          ),
        );
      return Number(fila?.count ?? 0);
    },

    async listarPorUsuario(idUsuario) {
      const filas = await executor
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
      return filas;
    },

    async listarPorHospital(idHospital) {
      const filas = await executor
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
        .where(eq(usuarioRol.idHospital, idHospital));
      return filas;
    },

    async darDeBajaAsignacion(idUsuario, idRol, idHospital) {
      const condiciones: SQL[] = [
        eq(usuarioRol.idUsuario, idUsuario),
        eq(usuarioRol.idRol, idRol),
        isNull(usuarioRol.fechaBaja),
      ];
      condiciones.push(
        idHospital === null
          ? isNull(usuarioRol.idHospital)
          : eq(usuarioRol.idHospital, idHospital),
      );
      await executor
        .update(usuarioRol)
        .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
        .where(and(...condiciones));
    },

    async listarAsignacionesPorIds(ids) {
      if (ids.length === 0) {
        return [];
      }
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
