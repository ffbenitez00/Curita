import { and, count, desc, eq, gte, ilike, lte, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  auditoria,
  hospital,
  persona,
  usuario,
} from '../../db/schema/index.js';
import { ordenar, type DireccionOrden } from '../../lib/orden.js';

export type RegistroAuditoriaInput = {
  idUsuario: string | null;
  idHospital: string | null;
  rol: string | null;
  modulo: string;
  accion: string;
  entidad: string | null;
  idEntidad: string | null;
  descripcion: string;
  datos: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
};

export type AuditoriaListada = {
  id: string;
  fechaAlta: Date;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  idHospital: string | null;
  hospitalNombre: string | null;
  rol: string | null;
  modulo: string;
  accion: string;
  entidad: string | null;
  idEntidad: string | null;
  descripcion: string;
  datos: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
};

export type ListarAuditoriaInput = {
  /** Alcance forzado por el service; null = global. */
  idHospitalScope: string | null;
  idHospital?: string;
  idUsuario?: string;
  modulo?: string;
  accion?: string;
  entidad?: string;
  idEntidad?: string;
  search?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  orden?: string;
  direccion?: DireccionOrden;
  limit: number;
  offset: number;
};

export interface AuditoriaRepository {
  registrar(input: RegistroAuditoriaInput): Promise<void>;
  listar(
    input: ListarAuditoriaInput,
  ): Promise<{ filas: AuditoriaListada[]; total: number }>;
  obtener(id: string): Promise<AuditoriaListada | undefined>;
}

const columnas = {
  id: auditoria.id,
  fechaAlta: auditoria.fechaAlta,
  idUsuario: auditoria.idUsuario,
  usuarioNombre: persona.nombre,
  usuarioApellido: persona.apellido,
  idHospital: auditoria.idHospital,
  hospitalNombre: hospital.nombre,
  rol: auditoria.rol,
  modulo: auditoria.modulo,
  accion: auditoria.accion,
  entidad: auditoria.entidad,
  idEntidad: auditoria.idEntidad,
  descripcion: auditoria.descripcion,
  datos: auditoria.datos,
  ip: auditoria.ip,
  userAgent: auditoria.userAgent,
};

function filtros(input: ListarAuditoriaInput): SQL | undefined {
  const condiciones: SQL[] = [];

  if (input.idHospitalScope) {
    condiciones.push(eq(auditoria.idHospital, input.idHospitalScope));
  } else if (input.idHospital) {
    condiciones.push(eq(auditoria.idHospital, input.idHospital));
  }
  if (input.idUsuario) {
    condiciones.push(eq(auditoria.idUsuario, input.idUsuario));
  }
  if (input.modulo) {
    condiciones.push(eq(auditoria.modulo, input.modulo));
  }
  if (input.accion) {
    condiciones.push(eq(auditoria.accion, input.accion));
  }
  if (input.entidad) {
    condiciones.push(eq(auditoria.entidad, input.entidad));
  }
  if (input.idEntidad) {
    condiciones.push(eq(auditoria.idEntidad, input.idEntidad));
  }
  if (input.search) {
    const patron = `%${input.search}%`;
    condiciones.push(
      or(
        ilike(auditoria.descripcion, patron),
        ilike(auditoria.entidad, patron),
        ilike(auditoria.idEntidad, patron),
        ilike(auditoria.modulo, patron),
        ilike(auditoria.accion, patron),
      ) as SQL,
    );
  }
  if (input.fechaDesde) {
    condiciones.push(gte(auditoria.fechaAlta, new Date(input.fechaDesde)));
  }
  if (input.fechaHasta) {
    condiciones.push(lte(auditoria.fechaAlta, new Date(input.fechaHasta)));
  }

  return condiciones.length > 0 ? and(...condiciones) : undefined;
}

function ordenamiento(input: ListarAuditoriaInput): SQL {
  if (input.orden === 'modulo') {
    return ordenar(auditoria.modulo, input.direccion);
  }
  if (input.orden === 'usuario') {
    return ordenar(persona.apellido, input.direccion);
  }
  if (input.orden === 'accion') {
    return ordenar(auditoria.accion, input.direccion);
  }
  if (input.orden === 'hospital') {
    return ordenar(hospital.nombre, input.direccion);
  }
  if (input.orden === 'entidad') {
    return ordenar(auditoria.entidad, input.direccion);
  }
  if (input.orden === 'descripcion') {
    return ordenar(auditoria.descripcion, input.direccion);
  }
  return ordenar(auditoria.fechaAlta, input.direccion ?? 'desc');
}

export function createAuditoriaRepository(
  executor: Executor,
): AuditoriaRepository {
  return {
    async registrar(input) {
      await executor.insert(auditoria).values(input);
    },

    async listar(input) {
      const where = filtros(input);
      const [filas, [{ total }]] = await Promise.all([
        executor
          .select(columnas)
          .from(auditoria)
          .leftJoin(usuario, eq(usuario.id, auditoria.idUsuario))
          .leftJoin(persona, eq(persona.id, usuario.idPersona))
          .leftJoin(hospital, eq(hospital.id, auditoria.idHospital))
          .where(where)
          .orderBy(ordenamiento(input), desc(auditoria.id))
          .limit(input.limit)
          .offset(input.offset),
        executor
          .select({ total: count() })
          .from(auditoria)
          .leftJoin(usuario, eq(usuario.id, auditoria.idUsuario))
          .leftJoin(persona, eq(persona.id, usuario.idPersona))
          .leftJoin(hospital, eq(hospital.id, auditoria.idHospital))
          .where(where),
      ]);

      return { filas, total };
    },

    async obtener(id) {
      const [fila] = await executor
        .select(columnas)
        .from(auditoria)
        .leftJoin(usuario, eq(usuario.id, auditoria.idUsuario))
        .leftJoin(persona, eq(persona.id, usuario.idPersona))
        .leftJoin(hospital, eq(hospital.id, auditoria.idHospital))
        .where(eq(auditoria.id, id))
        .limit(1);
      return fila;
    },
  };
}
