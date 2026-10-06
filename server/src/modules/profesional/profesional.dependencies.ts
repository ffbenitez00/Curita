import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createProfesionalRepository } from './profesional.repository.js';
import { createProfesionalService } from './profesional.service.js';

export const profesionalService = createProfesionalService({
  repository: createProfesionalRepository(db),
  // El alta de un profesional toca `profesional` y el subtipo: va en una sola
  // transaccion para no dejar la fila a medias.
  transaction: (fn) =>
    withTransaction(async (tx) => fn(createProfesionalRepository(tx))),
});

// Registrar profesionales es una operacion de administracion: la da un
// SUPER_ADMIN global o un HOSPITAL_ADMIN.
export const profesionalRequireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
})({
  roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN],
  permitirAlcanceGlobal: true,
});
