import { db, withTransaction } from '../../db.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import type { AuthDependencies, TransactionRunner } from './auth.service.js';

const transaction: TransactionRunner = (fn) =>
  withTransaction((tx) =>
    fn({
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
    }),
  );

const personaRepository = createPersonaRepository(db);

export const authDependencies: AuthDependencies = {
  transaction,
  hasher: argon2PasswordHasher,
  personaRepository,
};
