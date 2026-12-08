import { db, withTransaction } from '../../db.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createHospitalRepository } from '../hospital/hospital.repository.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createRolRepository } from '../rol/rol.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createProfesionalRepository } from './profesional.repository.js';
import { createProfesionalService } from './profesional.service.js';
import type { ProfesionalTransactionRunner } from './profesional.service.js';

const transaction: ProfesionalTransactionRunner = (fn) =>
  withTransaction(async (tx) =>
    fn({
      profesional: createProfesionalRepository(tx),
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
      rol: createRolRepository(tx),
      usuarioRol: createUsuarioRolRepository(tx),
    }),
  );

export const profesionalService = createProfesionalService({
  repository: createProfesionalRepository(db),
  personaRepository: createPersonaRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  rolRepository: createRolRepository(db),
  usuarioRolRepository: createUsuarioRolRepository(db),
  hospitalRepository: createHospitalRepository(db),
  hasher: argon2PasswordHasher,
  transaction,
});

// Directorio y alta de profesionales: acotado al hospital activo.
export const profesionalRequireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN],
  hospitalIdQuery: 'idHospital',
  hospitalIdBody: 'idHospital',
  permitirAlcanceGlobal: true,
  hospitalIdOpcional: true,
});
