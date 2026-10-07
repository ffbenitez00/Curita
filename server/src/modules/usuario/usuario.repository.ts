import { and, eq, isNull, sql, or } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { persona, usuario, usuarioRol, rol } from '../../db/schema/index.js';

export type CreateUsuarioInput = {
  personaId: string;
  passwordHash: string;
};

export type UsuarioCreado = {
  id: string;
  personaId: string;
};

export type UsuarioConCredenciales = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento: number | null;
  passwordHash: string;
  fechaBaja: Date | null;
};

export type UsuarioActivo = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento: number | null;
  mustChangePassword: boolean;
};

export type UsuarioListado = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  numeroDocumento: number | null;
  fechaBaja: Date | null;
  roles: string[];
};

export interface UsuarioRepository {
  crear(input: CreateUsuarioInput): Promise<UsuarioCreado>;
  buscarPorEmailConCredenciales(
    email: string,
  ): Promise<UsuarioConCredenciales | undefined>;
  buscarActivoPorId(id: string): Promise<UsuarioActivo | undefined>;
  buscarPasswordHashPorId(id: string): Promise<string | undefined>;
  listarPorHospital(
    idHospital: string,
    query: {
      q?: string;
      rol?: string;
      estado?: 'activos' | 'bajas' | 'todos';
      pagina: number;
      porPagina: number;
    },
  ): Promise<{
    items: UsuarioListado[];
    total: number;
    pagina: number;
    porPagina: number;
    totalPaginas: number;
  }>;
  actualizarPasswordHash(id: string, passwordHash: string): Promise<void>;
  darDeBaja(id: string): Promise<void>;
  reactivar(id: string): Promise<void>;
}

export function createUsuarioRepository(executor: Executor): UsuarioRepository {
  return {
    async crear({ personaId, passwordHash }) {
      const [row] = await executor
        .insert(usuario)
        .values({ idPersona: personaId, passwordHash })
        .returning({ id: usuario.id, personaId: usuario.idPersona });
      return row;
    },

    async buscarPorEmailConCredenciales(email) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          passwordHash: usuario.passwordHash,
          fechaBaja: usuario.fechaBaja,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(sql`lower(${persona.email}) = ${email.toLowerCase()}`)
        .limit(1);
      return row;
    },

    async buscarActivoPorId(id) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
          mustChangePassword: usuario.mustChangePassword,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(and(eq(usuario.id, id), isNull(usuario.fechaBaja)))
        .limit(1);
      return row;
    },

    async buscarPasswordHashPorId(id) {
      const [row] = await executor
        .select({ passwordHash: usuario.passwordHash })
        .from(usuario)
        .where(eq(usuario.id, id))
        .limit(1);
      return row?.passwordHash;
    },

    async listarPorHospital(idHospital, query) {
      const { q, rol: rolFiltro, estado, pagina, porPagina } = query;

      const conditions = [
        eq(usuarioRol.idHospital, idHospital),
        isNull(usuarioRol.fechaBaja),
        isNull(rol.fechaBaja),
      ];

      if (rolFiltro) {
        conditions.push(eq(rol.nombre, rolFiltro));
      }

      if (q) {
        conditions.push(
          or(
            sql`${persona.nombre} ILIKE ${`%${q}%`}`,
            sql`${persona.apellido} ILIKE ${`%${q}%`}`,
            sql`${persona.email} ILIKE ${`%${q}%`}`,
          )!,
        );
      }

      if (estado === 'activos') {
        conditions.push(isNull(usuario.fechaBaja));
      } else if (estado === 'bajas') {
        conditions.push(sql`${usuario.fechaBaja} IS NOT NULL`);
      }

      const where = and(...conditions);

      const [{ count: total }] = await executor
        .select({ count: sql<number>`count(DISTINCT ${usuario.id})` })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .innerJoin(usuarioRol, eq(usuario.id, usuarioRol.idUsuario))
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(where);

      // El join con `usuario_rol` devuelve una fila por rol, asi que un `limit`
      // normal cortaria usuarios a la mitad y `total` no cuadraria con la
      // pagina. `dense_rank` numera usuarios (no filas) con el orden pedido, y
      // el filtro por rango deja la pagina completa con todos sus roles.
      const filas = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
          numeroDocumento: persona.numeroDocumento,
          fechaBaja: usuario.fechaBaja,
          rolNombre: rol.nombre,
          posicion: sql<number>`dense_rank() over (
            order by ${persona.apellido}, ${persona.nombre}, ${usuario.id}
          )`,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .innerJoin(usuarioRol, eq(usuario.id, usuarioRol.idUsuario))
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(where)
        .orderBy(
          sql`dense_rank() over (
            order by ${persona.apellido}, ${persona.nombre}, ${usuario.id}
          )`,
        );

      const items: UsuarioListado[] = [];
      let rankActual = 0;

      for (const fila of filas) {
        if (fila.posicion !== rankActual) {
          if (rankActual >= pagina + porPagina) break;
          rankActual = fila.posicion;
        }
        if (fila.posicion < pagina || fila.posicion >= pagina + porPagina) {
          continue;
        }

        const item = items.find((existente) => existente.id === fila.id);
        if (item) {
          item.roles.push(fila.rolNombre);
          continue;
        }

        items.push({
          id: fila.id,
          personaId: fila.personaId,
          nombre: fila.nombre,
          apellido: fila.apellido,
          email: fila.email,
          numeroDocumento: fila.numeroDocumento,
          fechaBaja: fila.fechaBaja,
          roles: [fila.rolNombre],
        });
      }

      return {
        items,
        total,
        pagina,
        porPagina,
        totalPaginas: Math.ceil(total / porPagina),
      };
    },

    async actualizarPasswordHash(id, passwordHash) {
      // El hash solo cambia por `PATCH /auth/password`, asi que este es el
      // unico lugar donde el recordatorio se apaga.
      await executor
        .update(usuario)
        .set({
          passwordHash,
          mustChangePassword: false,
          fechaActualizacion: new Date(),
        })
        .where(eq(usuario.id, id));
    },

    async darDeBaja(id) {
      await executor
        .update(usuario)
        .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
        .where(eq(usuario.id, id));
    },

    async reactivar(id) {
      await executor
        .update(usuario)
        .set({ fechaBaja: null, fechaActualizacion: new Date() })
        .where(eq(usuario.id, id));
    },
  };
}
