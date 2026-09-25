import type { Executor } from '../../db.js';
import { usuario } from '../../db/schema/index.js';

export type CreateUsuarioInput = {
  personaId: string;
  passwordHash: string;
};

export type UsuarioCreado = {
  id: string;
  personaId: string;
};

export interface UsuarioRepository {
  crear(input: CreateUsuarioInput): Promise<UsuarioCreado>;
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
  };
}
