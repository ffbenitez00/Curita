import { and, eq, isNull, sql } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { persona, usuario } from '../../db/schema/index.js';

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
  passwordHash: string;
  fechaBaja: Date | null;
};

export type UsuarioActivo = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
};

export interface UsuarioRepository {
  crear(input: CreateUsuarioInput): Promise<UsuarioCreado>;
  buscarPorEmailConCredenciales(
    email: string,
  ): Promise<UsuarioConCredenciales | undefined>;
  buscarActivoPorId(id: string): Promise<UsuarioActivo | undefined>;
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
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(and(eq(usuario.id, id), isNull(usuario.fechaBaja)))
        .limit(1);
      return row;
    },
  };
}
