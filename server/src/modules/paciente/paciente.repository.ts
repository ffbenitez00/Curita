import { and, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { paciente, usuario } from '../../db/schema/index.js';

export type CreatePacienteInput = {
  personaId: string;
  obraSocial?: string | null;
};

export interface PacienteRepository {
  crear(input: CreatePacienteInput): Promise<{ personaId: string }>;
  buscarPorUsuario(
    idUsuario: string,
  ): Promise<{ idPersona: string } | undefined>;
}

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
  };
}
