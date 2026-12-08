import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from './paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createRolRepository } from '../rol/rol.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createPacienteService } from './paciente.service.js';
import type { PacienteTransactionRunner } from './paciente.service.js';

const transaction: PacienteTransactionRunner = (fn) =>
  withTransaction(async (tx) =>
    fn({
      paciente: createPacienteRepository(tx),
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
      rol: createRolRepository(tx),
      usuarioRol: createUsuarioRolRepository(tx),
    }),
  );

export const pacienteService = createPacienteService({
  repository: createPacienteRepository(db),
  personaRepository: createPersonaRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  usuarioRolRepository: createUsuarioRolRepository(db),
  transaction,
});

/**
 * Portal del paciente: la vista activa es `PACIENTE`, sin hospital, y el
 * service obtiene la persona del actor. Nunca acepta un id del cliente.
 */
export const pacientePropioRequireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  roles: [ROLES.PACIENTE],
});
