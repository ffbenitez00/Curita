import type { Executor } from '../../db.js';
import { paciente } from '../../db/schema/index.js';

export type CreatePacienteInput = {
  personaId: string;
  obraSocial?: string | null;
};

export interface PacienteRepository {
  crear(input: CreatePacienteInput): Promise<{ personaId: string }>;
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
  };
}
