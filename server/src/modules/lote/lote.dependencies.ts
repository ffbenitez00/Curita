import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createLoteRepository } from './lote.repository.js';
import { createLoteService } from './lote.service.js';

export const loteService = createLoteService({
  repository: createLoteRepository(db, withTransaction),
});

const requireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
});

/**
 * Cada ruta declara sobre que hospital opera: en el query para las lecturas y
 * en el body para las escrituras. Este middleware lee `hospitalId` de cualquiera
 * de los dos, verifica que el actor tenga asignacion en ese hospital y lo deja
 * en `actor.idHospitalActivo`.
 *
 * El alcance se valida contra las asignaciones, no contra el rol: un
 * SUPER_ADMIN sin asignacion a ese hospital tambien queda fuera.
 */
export const loteRequireHospital = requireActor({
  roles: [
    ROLES.RECEPCIONISTA,
    ROLES.MEDICO,
    ROLES.ENFERMERO,
    ROLES.PACIENTE,
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
  ],
  hospitalIdQuery: 'hospitalId',
  hospitalIdBody: 'hospitalId',
  permitirAlcanceGlobal: true,
});

// Alta de stock: lo hace la farmacia del hospital, no un profesional.
export const loteRequireAdmin = requireActor({
  roles: [ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN],
  permitirAlcanceGlobal: true,
});

// Despacho y cambios de estado de stock o de receta.
export const loteRequireDespacho = requireActor({
  roles: [
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
    ROLES.MEDICO,
    ROLES.ENFERMERO,
  ],
  permitirAlcanceGlobal: true,
});

// Prescribir: `receta.id_persona` referencia `medico.id_persona`.
export const loteRequireMedico = requireActor({
  roles: [ROLES.MEDICO, ROLES.SUPER_ADMIN],
  permitirAlcanceGlobal: true,
});

/**
 * Lectura de una receta puntual (`GET /recetas/:id`): no viaja `hospitalId` en
 * query ni body, asi que el hospital activo sale de la asignacion del actor
 * (null si no tiene, p. ej. un PACIENTE) y el service acota el alcance con
 * `exigirHospital` + alcance de fila por permiso.
 *
 * Incluye FARMACEUTA y AUDITOR, que leen recetas (`recetas.ver_todos` /
 * `recetas.ver`) y son los que imprimen la receta al dispensarla.
 */
export const loteRequireReceta = requireActor({
  roles: [
    ROLES.RECEPCIONISTA,
    ROLES.MEDICO,
    ROLES.ENFERMERO,
    ROLES.PACIENTE,
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
    ROLES.FARMACEUTA,
    ROLES.AUDITOR,
  ],
  permitirAlcanceGlobal: true,
});
