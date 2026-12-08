import { db, withTransaction } from '../../db.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createHospitalRepository } from '../hospital/hospital.repository.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createProfesionalRepository } from '../profesional/profesional.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createRolRepository } from '../rol/rol.repository.js';
import { createUsuarioRepository } from './usuario.repository.js';
import { createUsuarioRolRepository } from './usuarioRol.repository.js';
import { createUsuarioService } from './usuario.service.js';

// Tipo para el executor de transacción de drizzle
type TxExecutor = Parameters<Parameters<typeof withTransaction>[0]>[0];

/**
 * Transacción para el módulo usuario. Incluye los repositorios necesarios
 * para la creación transaccional de usuario + roles + profesional.
 * También expone el executor (tx) para consultas directas cuando sea necesario.
 */
export type TransactionRunner = <T>(
  fn: (repos: {
    persona: ReturnType<typeof createPersonaRepository>;
    usuario: ReturnType<typeof createUsuarioRepository>;
    rol: ReturnType<typeof createRolRepository>;
    usuarioRol: ReturnType<typeof createUsuarioRolRepository>;
    paciente: ReturnType<typeof createPacienteRepository>;
    profesional: ReturnType<typeof createProfesionalRepository>;
    tx: TxExecutor;
  }) => Promise<T>,
) => Promise<T>;

const transaction: TransactionRunner = (fn) =>
  withTransaction(async (tx) => {
    const repos = {
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
      rol: createRolRepository(tx),
      usuarioRol: createUsuarioRolRepository(tx),
      paciente: createPacienteRepository(tx),
      // Para profesional, el repositorio corre sobre el executor de la
      // transaccion para que el alta sea atomica.
      profesional: createProfesionalRepository(tx),
      tx,
    };
    return fn(repos);
  });

export const usuarioService = createUsuarioService({
  transaction,
  repository: createUsuarioRepository(db),
  usuarioRolRepository: createUsuarioRolRepository(db),
  personaRepository: createPersonaRepository(db),
  rolRepository: createRolRepository(db),
  hospitalRepository: createHospitalRepository(db),
  hasher: argon2PasswordHasher,
});

/**
 * Middleware para operaciones de usuarios que requieren hospital.
 * Permite a SUPER_ADMIN global operar sobre cualquier hospital y a AUDITOR
 * consultar el listado/ficha de su hospital; las mutaciones siguen protegidas
 * por sus permisos y por las reglas del service.
 */
export const usuarioRequireHospital = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN, ROLES.AUDITOR],
  hospitalIdQuery: 'hospitalId',
  hospitalIdBody: 'hospitalId',
  permitirAlcanceGlobal: true,
  // Sin hospital en el request el alcance lo fija la vista activa. Un
  // SUPER_ADMIN global queda con `null` y puede listar todas las cuentas.
  hospitalIdOpcional: true,
});

/**
 * Habilitar/deshabilitar cuentas es una operacion global. El rol activo debe
 * ser SUPER_ADMIN sin hospital: un HOSPITAL_ADMIN no puede hacerlo ni aunque
 * la matriz de permisos cambie.
 */
export const usuarioRequireSuperAdminGlobal = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  rolGlobal: [ROLES.SUPER_ADMIN],
});
