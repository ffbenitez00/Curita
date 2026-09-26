import type { Executor } from '../../db.js';
import { usuarioRol } from '../../db/schema/index.js';

export type CreateUsuarioRolInput = {
  idUsuario: string;
  idRol: string;
  idHospital: string | null;
};

export interface UsuarioRolRepository {
  asignar(input: CreateUsuarioRolInput): Promise<void>;
}

export function createUsuarioRolRepository(
  executor: Executor,
): UsuarioRolRepository {
  return {
    async asignar(input) {
      await executor.insert(usuarioRol).values(input);
    },
  };
}
