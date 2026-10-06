import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createFarmacoRepository } from './farmaco.repository.js';
import { createFarmacoService } from './farmaco.service.js';

export const farmacoService = createFarmacoService({
  repository: createFarmacoRepository(db, withTransaction),
});

// Cargar el catalogo es administracion. No se acota por hospital porque
// `farmaco` no tiene `id_hospital`: el catalogo es global.
export const farmacoRequireAdmin = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  roles: [ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN],
  permitirAlcanceGlobal: true,
});
