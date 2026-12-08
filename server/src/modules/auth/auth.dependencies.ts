import { db, withTransaction } from '../../db.js';
import { env } from '../../env.js';
import { createTokenService, durationToSeconds } from '../../lib/jwt.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createAuthenticate } from '../../middleware/authenticate.js';
import {
  createRequireHospitalAccess,
  createRequireRole,
} from '../../middleware/authorize.js';
import { createHospitalRepository } from '../hospital/hospital.repository.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPermisoRepository } from '../permiso/permiso.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createProfesionalRepository } from '../profesional/profesional.repository.js';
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

const tokenService = createTokenService({
  secret: env.jwtSecret,
  expiresIn: env.jwtExpiresIn,
});

const usuarioRepository = createUsuarioRepository(db);
const usuarioRolRepository = createUsuarioRolRepository(db);

export const authDependencies: AuthDependencies = {
  transaction,
  hasher: argon2PasswordHasher,
  personaRepository: createPersonaRepository(db),
  usuarioRepository,
  usuarioRolRepository,
  pacienteRepository: createPacienteRepository(db),
  permisoRepository: createPermisoRepository(db),
  hospitalRepository: createHospitalRepository(db),
  profesionalRepository: createProfesionalRepository(db),
  tokenService,
  expiresInSeconds: durationToSeconds(env.jwtExpiresIn),
};

export const authenticate = createAuthenticate({
  tokenService,
  usuarioRepository,
});

// Primitivas de autorización listas para 004 (no se montan en 003).
export const requireRole = createRequireRole(usuarioRolRepository);
export const requireHospitalAccess =
  createRequireHospitalAccess(usuarioRolRepository);
