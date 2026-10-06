import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createEstudioRepository } from './estudio.repository.js';
import { createEstudioService } from './estudio.service.js';

export const estudioService = createEstudioService({
  repository: createEstudioRepository(db, withTransaction),
});

// Un PACIENTE tambien puede listar: el servicio le acota el alcance a su propia
// ficha, asi que no hace falta un middleware aparte para el alcance.
export const estudioRequireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  roles: [
    ROLES.MEDICO,
    ROLES.ENFERMERO,
    ROLES.RECEPCIONISTA,
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
    ROLES.PACIENTE,
  ],
  permitirAlcanceGlobal: true,
});
