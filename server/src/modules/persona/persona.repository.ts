import { eq, sql } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { persona } from '../../db/schema/index.js';

export type CreatePersonaInput = {
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string;
  email: string;
  domicilio: string;
};

export type PersonaCreada = {
  id: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
};

export type ActualizarPersonaInput = {
  nombre?: string;
  apellido?: string;
  telefono?: string;
  email?: string;
  domicilio?: string;
};

export interface PersonaRepository {
  buscarPorNumeroDocumento(
    numeroDocumento: number,
  ): Promise<{ id: string } | undefined>;
  buscarPorEmail(email: string): Promise<{ id: string } | undefined>;
  buscarPorEmailExcluyendo(
    email: string,
    excluirIdPersona: string,
  ): Promise<{ id: string } | undefined>;
  crear(input: CreatePersonaInput): Promise<PersonaCreada>;
  actualizar(id: string, input: ActualizarPersonaInput): Promise<PersonaCreada>;
}

export function createPersonaRepository(executor: Executor): PersonaRepository {
  return {
    async buscarPorNumeroDocumento(numeroDocumento) {
      const [row] = await executor
        .select({ id: persona.id })
        .from(persona)
        .where(eq(persona.numeroDocumento, numeroDocumento))
        .limit(1);
      return row;
    },

    async buscarPorEmail(email) {
      const [row] = await executor
        .select({ id: persona.id })
        .from(persona)
        .where(sql`lower(${persona.email}) = ${email.toLowerCase()}`)
        .limit(1);
      return row;
    },

    async buscarPorEmailExcluyendo(email, excluirIdPersona) {
      const [row] = await executor
        .select({ id: persona.id })
        .from(persona)
        .where(
          sql`lower(${persona.email}) = ${email.toLowerCase()} AND ${persona.id} != ${excluirIdPersona}`,
        )
        .limit(1);
      return row;
    },

    async crear(input) {
      const [row] = await executor.insert(persona).values(input).returning();
      return row;
    },

    async actualizar(id, input) {
      const [row] = await executor
        .update(persona)
        .set({ ...input, fechaActualizacion: new Date() })
        .where(eq(persona.id, id))
        .returning();
      return row;
    },
  };
}
