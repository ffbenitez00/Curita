import {
  and,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { hospital } from '../../db/schema/index.js';
import { ordenarTexto } from '../../lib/orden.js';
import { urlLogo } from './hospital.logo.js';

/** Estado con el que se filtra el listado de hospitales. */
export type HospitalEstado = 'activos' | 'baja' | 'todos';

/** Filtros del listado: texto (`q`) y estado. */
export type ListarHospitalesFiltros = {
  /** Coincide con nombre o CUIT; ausente/vacío = sin filtro. */
  q?: string;
  estado: HospitalEstado;
};

/** Fila completa de un hospital, tal como la consume el listado. */
export type HospitalBasico = {
  id: string;
  nombre: string;
  cuit: string;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  ciudad: string | null;
  provincia: string | null;
  /** 0 cuando no esta configurado (default del negocio). */
  minutosTolerancia: number;
  /**
   * URL pública del logo (`/logos/{token}/hospital-logo.png`) o `null` si el
   * hospital no tiene uno. La presencia real del archivo no se chequea en el
   * listado: el client decide el fallback por vista.
   */
  logoUrl: string | null;
  /** Timestamp de la baja lógica; `null` = hospital activo. */
  fechaBaja: Date | null;
};

/**
 * Filas minimas para la sesion de un usuario (dashboard y selector de ambito).
 * El logo viaja como URL opaca: no hace falta el CUIT ni el id para resolverlo.
 */
export type HospitalNombre = {
  id: string;
  nombre: string;
  logoUrl: string | null;
};

export type ConfiguracionHospital = {
  id: string;
  /** 0 cuando no esta configurado (default del negocio). */
  minutosTolerancia: number;
};

export type CrearHospitalInput = {
  nombre: string;
  cuit: string;
  telefono?: string | null;
  email?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  provincia?: string | null;
  minutosTolerancia: number;
};

export type ActualizarHospitalInput = {
  nombre?: string;
  cuit?: string;
  telefono?: string | null;
  email?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  provincia?: string | null;
};

/**
 * `%` y `_` son comodines de `LIKE`: sin escaparlos, un termino con esos
 * caracteres matchearia de mas. La barra invertida es el caracter de escape
 * por defecto de Postgres.
 */
function escaparLike(termino: string): string {
  return termino.replace(/[\\%_]/g, (caracter) => `\\${caracter}`);
}

export interface HospitalRepository {
  listarPorIds(ids: string[]): Promise<HospitalNombre[]>;
  /** Listado completo (sin paginar) filtrando por texto y estado. */
  listar(filtros: ListarHospitalesFiltros): Promise<HospitalBasico[]>;
  crear(input: CrearHospitalInput): Promise<{ id: string }>;
  /**
   * Actualiza los campos presentes del hospital activo (un campo en `null` se
   * limpia, un campo ausente no se toca). `false` si el hospital no existe o
   * esta dado de baja.
   */
  actualizar(id: string, campos: ActualizarHospitalInput): Promise<boolean>;
  obtenerConfiguracion(id: string): Promise<ConfiguracionHospital | undefined>;
  actualizarConfiguracion(
    id: string,
    campos: { minutosTolerancia: number },
  ): Promise<boolean>;
  /**
   * Baja lógica de un hospital activo (`fecha_baja = now()`). `false` si el
   * hospital no existe o ya está dado de baja.
   */
  marcarBaja(id: string): Promise<boolean>;
  /**
   * Alta lógica de un hospital dado de baja (`fecha_baja = null`). `false` si
   * el hospital no existe o ya está activo.
   */
  reactivar(id: string): Promise<boolean>;
  /** `true` si el hospital existe y está activo. */
  existeActivo(id: string): Promise<boolean>;
  /**
   * Token opaco del logo de un hospital activo. `undefined` si no existe o
   * está dado de baja; `logoToken: null` si todavía no tiene logo.
   */
  obtenerLogoToken(
    id: string,
  ): Promise<{ id: string; logoToken: string | null } | undefined>;
  /** Fija o limpia el token del logo de un hospital activo. */
  actualizarLogoToken(id: string, logoToken: string | null): Promise<boolean>;
}

export function createHospitalRepository(
  executor: Executor,
): HospitalRepository {
  return {
    async listarPorIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      const filas = await executor
        .select({
          id: hospital.id,
          nombre: hospital.nombre,
          logoToken: hospital.logoToken,
        })
        .from(hospital)
        .where(and(inArray(hospital.id, ids), isNull(hospital.fechaBaja)));
      return filas.map(({ logoToken, ...fila }) => ({
        ...fila,
        logoUrl: urlLogo(logoToken),
      }));
    },

    async listar({ q, estado }) {
      const condiciones: SQL[] = [];
      if (estado === 'activos') {
        condiciones.push(isNull(hospital.fechaBaja));
      } else if (estado === 'baja') {
        condiciones.push(isNotNull(hospital.fechaBaja));
      }
      if (q) {
        const patron = `%${escaparLike(q)}%`;
        condiciones.push(
          or(ilike(hospital.nombre, patron), ilike(hospital.cuit, patron))!,
        );
      }

      const filas = await executor
        .select({
          id: hospital.id,
          nombre: hospital.nombre,
          cuit: hospital.cuit,
          telefono: hospital.telefono,
          email: hospital.email,
          direccion: hospital.direccion,
          ciudad: hospital.ciudad,
          provincia: hospital.provincia,
          minutosTolerancia: sql<number>`coalesce(${hospital.minutosTolerancia}, 0)`,
          logoToken: hospital.logoToken,
          fechaBaja: hospital.fechaBaja,
        })
        .from(hospital)
        .where(condiciones.length > 0 ? and(...condiciones) : undefined)
        .orderBy(ordenarTexto(hospital.nombre, 'asc'));

      return filas.map(({ logoToken, ...fila }) => ({
        ...fila,
        logoUrl: urlLogo(logoToken),
      }));
    },

    async crear(input) {
      const [row] = await executor
        .insert(hospital)
        .values({
          nombre: input.nombre,
          cuit: input.cuit,
          telefono: input.telefono ?? null,
          email: input.email ?? null,
          direccion: input.direccion ?? null,
          ciudad: input.ciudad ?? null,
          provincia: input.provincia ?? null,
          // Al alta el hospital nace con tolerancia 0 (sin espera).
          minutosTolerancia: input.minutosTolerancia,
        })
        .returning({ id: hospital.id });
      return row;
    },

    async actualizar(id, campos) {
      const set: Partial<typeof hospital.$inferInsert> = {
        fechaActualizacion: new Date(),
      };
      if (campos.nombre !== undefined) {
        set.nombre = campos.nombre;
      }
      if (campos.cuit !== undefined) {
        set.cuit = campos.cuit;
      }
      if (campos.telefono !== undefined) {
        set.telefono = campos.telefono;
      }
      if (campos.email !== undefined) {
        set.email = campos.email;
      }
      if (campos.direccion !== undefined) {
        set.direccion = campos.direccion;
      }
      if (campos.ciudad !== undefined) {
        set.ciudad = campos.ciudad;
      }
      if (campos.provincia !== undefined) {
        set.provincia = campos.provincia;
      }
      const filas = await executor
        .update(hospital)
        .set(set)
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .returning({ id: hospital.id });
      return filas.length > 0;
    },

    async obtenerConfiguracion(id) {
      const filas = await executor
        .select({
          id: hospital.id,
          minutosTolerancia: sql<number>`coalesce(${hospital.minutosTolerancia}, 0)`,
        })
        .from(hospital)
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .limit(1);
      if (filas.length === 0) {
        return undefined;
      }
      return filas[0];
    },

    async actualizarConfiguracion(id, campos) {
      const ahora = new Date();
      const filas = await executor
        .update(hospital)
        .set({ ...campos, fechaActualizacion: ahora })
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .returning({ id: hospital.id });
      return filas.length > 0;
    },

    async marcarBaja(id) {
      const filas = await executor
        .update(hospital)
        .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .returning({ id: hospital.id });
      return filas.length > 0;
    },

    async reactivar(id) {
      const filas = await executor
        .update(hospital)
        .set({ fechaBaja: null, fechaActualizacion: new Date() })
        .where(and(eq(hospital.id, id), isNotNull(hospital.fechaBaja)))
        .returning({ id: hospital.id });
      return filas.length > 0;
    },

    async existeActivo(id) {
      const filas = await executor
        .select({ id: hospital.id })
        .from(hospital)
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .limit(1);
      return filas.length > 0;
    },

    async obtenerLogoToken(id) {
      const [fila] = await executor
        .select({ id: hospital.id, logoToken: hospital.logoToken })
        .from(hospital)
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .limit(1);
      return fila;
    },

    async actualizarLogoToken(id, logoToken) {
      const filas = await executor
        .update(hospital)
        .set({ logoToken, fechaActualizacion: new Date() })
        .where(and(eq(hospital.id, id), isNull(hospital.fechaBaja)))
        .returning({ id: hospital.id });
      return filas.length > 0;
    },
  };
}
