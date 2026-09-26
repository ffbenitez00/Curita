import { db, withTransaction } from '../../db.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createRolRepository } from '../rol/rol.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import type { AuthDependencies, TransactionRunner } from './auth.service.js';

const transaction: TransactionRunner = (fn) =>
  withTransaction((tx) =>
    fn({
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
      rol: createRolRepository(tx),
      usuarioRol: createUsuarioRolRepository(tx),
      paciente: createPacienteRepository(tx),
    }),
  );

const personaRepository = createPersonaRepository(db);

export const authDependencies: AuthDependencies = {
  transaction,
  hasher: argon2PasswordHasher,
  personaRepository,
};
