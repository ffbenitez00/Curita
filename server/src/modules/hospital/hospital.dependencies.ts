import { db } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createHospitalRepository } from './hospital.repository.js';
import { createHospitalService } from './hospital.service.js';

export const hospitalService = createHospitalService({
  repository: createHospitalRepository(db),
});

/**
 * Middleware para operaciones de hospitales que requieren SUPER_ADMIN global.
 * Permite a SUPER_ADMIN global operar sobre cualquier hospital.
 */
export const hospitalRequireSuperAdmin = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  rolGlobal: [ROLES.SUPER_ADMIN],
  permitirAlcanceGlobal: true,
});