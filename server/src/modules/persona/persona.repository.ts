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
  // `sexo` y `fechaNacimiento` se editan desde la ficha del profesional y del
  // paciente. El documento no viaja: es inmutable una vez creada la persona.
  sexo?: 'Masculino' | 'Femenino' | 'Otro';
  fechaNacimiento?: string | null;
  telefono?: string | null;
  email?: string;
  domicilio?: string | null;
};

export interface PersonaRepository {
  /**
   * Devuelve la fila completa: el onboarding por DNI necesita distinguir una
   * persona sin cuenta y, verificada la fecha de nacimiento, precargar sus
   * datos editables.
   */
  buscarPorNumeroDocumento(
    numeroDocumento: number,
  ): Promise<PersonaCreada | undefined>;
  /** Igual que el DNI: `checkEmail` necesita saber si la ficha ya tiene usuario. */
  buscarPorEmail(email: string): Promise<PersonaCreada | undefined>;
  buscarPorEmailExcluyendo(
    email: string,
    excluirIdPersona: string,
  ): Promise<{ id: string } | undefined>;
  crear(input: CreatePersonaInput): Promise<PersonaCreada>;
  obtenerPorId(id: string): Promise<PersonaCreada | undefined>;
  actualizar(id: string, input: ActualizarPersonaInput): Promise<PersonaCreada>;
}

export function createPersonaRepository(executor: Executor): PersonaRepository {
  return {
    async buscarPorNumeroDocumento(numeroDocumento) {
      const [row] = await executor
        .select()
        .from(persona)
        .where(eq(persona.numeroDocumento, numeroDocumento))
        .limit(1);
      return row;
    },

    async buscarPorEmail(email) {
      const [row] = await executor
        .select()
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

    async obtenerPorId(id) {
      const [row] = await executor
        .select()
        .from(persona)
        .where(eq(persona.id, id))
        .limit(1);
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
