import { and, asc, count, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { paciente, persona, usuario } from '../../db/schema/index.js';

export type CreatePacienteInput = {
  personaId: string;
  obraSocial?: string | null;
};

/** Fila de listado: datos de persona + obra social, pacientes activos. */
export type PacienteListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
  obraSocial: string | null;
};

/** Ficha del paciente (mismo shape que el listado). */
export type PacienteFicha = PacienteListado;

export type ListarPacientesInput = {
  search?: string;
  obraSocial?: string;
  limit: number;
  offset: number;
};

export type CrearPacientePersonaInput = {
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento?: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono?: string | null;
  email?: string | null;
  domicilio?: string | null;
  obraSocial?: string | null;
};

export interface PacienteRepository {
  crear(input: CreatePacienteInput): Promise<{ personaId: string }>;
  buscarPorUsuario(
    idUsuario: string,
  ): Promise<{ idPersona: string } | undefined>;
  listar(
    input: ListarPacientesInput,
  ): Promise<{ filas: PacienteListado[]; total: number }>;
  obtenerPorId(idPersona: string): Promise<PacienteFicha | undefined>;
  crearPersonaYPaciente(
    input: CrearPacientePersonaInput,
  ): Promise<{ idPersona: string }>;
}

function condicionesListado(input: ListarPacientesInput): SQL | undefined {
  const condiciones: SQL[] = [isNull(paciente.fechaBaja)];
  if (input.search) {
    const termino = `%${input.search}%`;
    condiciones.push(
      or(
        ilike(persona.apellido, termino),
        ilike(persona.nombre, termino),
        sql`${persona.numeroDocumento}::text ilike ${termino}`,
      )!,
    );
  }
  if (input.obraSocial) {
    condiciones.push(eq(paciente.obraSocial, input.obraSocial));
  }
  return and(...condiciones);
}

const columnasListado = {
  idPersona: persona.id,
  nombre: persona.nombre,
  apellido: persona.apellido,
  numeroDocumento: persona.numeroDocumento,
  fechaNacimiento: persona.fechaNacimiento,
  sexo: persona.sexo,
  telefono: persona.telefono,
  email: persona.email,
  domicilio: persona.domicilio,
  obraSocial: paciente.obraSocial,
};

export function createPacienteRepository(
  executor: Executor,
): PacienteRepository {
  return {
    async crear({ personaId, obraSocial = null }) {
      const [row] = await executor
        .insert(paciente)
        .values({ idPersona: personaId, obraSocial })
        .returning({ personaId: paciente.idPersona });
      return row;
    },

    async buscarPorUsuario(idUsuario) {
      // `paciente` no tiene id de usuario: se llega por el join con `usuario`
      // para resolver la ficha de un usuario desde su id.
      const [row] = await executor
        .select({ idPersona: paciente.idPersona })
        .from(paciente)
        .innerJoin(usuario, eq(usuario.idPersona, paciente.idPersona))
        .where(and(eq(usuario.id, idUsuario), isNull(paciente.fechaBaja)));
      return row;
    },

    async listar(input) {
      const condiciones = condicionesListado(input);
      const desde = executor
        .select(columnasListado)
        .from(paciente)
        .innerJoin(persona, eq(persona.id, paciente.idPersona))
        .where(condiciones);

      const [filas, totales] = await Promise.all([
        desde
          .orderBy(asc(persona.apellido), asc(persona.nombre))
          .limit(input.limit)
          .offset(input.offset),
        executor
          .select({ total: count() })
          .from(paciente)
          .innerJoin(persona, eq(persona.id, paciente.idPersona))
          .where(condiciones),
      ]);

      return { filas, total: totales[0]?.total ?? 0 };
    },

    async obtenerPorId(idPersona) {
      const [row] = await executor
        .select(columnasListado)
        .from(paciente)
        .innerJoin(persona, eq(persona.id, paciente.idPersona))
        .where(
          and(eq(paciente.idPersona, idPersona), isNull(paciente.fechaBaja)),
        )
        .limit(1);
      return row;
    },

    // Alta de paciente = persona + fila de paciente en la misma transaccion.
    // Inserta la persona directo (y no via `persona.crear`) porque ahi el
    // email es obligatorio y acá es opcional: un `''` chocaría con el índice
    // unico `persona_email_lower_idx` entre pacientes sin email.
    async crearPersonaYPaciente(input) {
      const [personaFila] = await executor
        .insert(persona)
        .values({
          nombre: input.nombre,
          apellido: input.apellido,
          numeroDocumento: input.numeroDocumento,
          fechaNacimiento: input.fechaNacimiento ?? null,
          sexo: input.sexo,
          telefono: input.telefono ?? null,
          email: input.email ?? null,
          domicilio: input.domicilio ?? null,
        })
        .returning({ id: persona.id });

      await executor.insert(paciente).values({
        idPersona: personaFila.id,
        obraSocial: input.obraSocial ?? null,
      });

      return { idPersona: personaFila.id };
    },
  };
}
