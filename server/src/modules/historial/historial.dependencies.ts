import { db } from '../../db.js';
import {
  createRequireActor,
  type ActorOpciones,
} from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createHistorialRepository } from './historial.repository.js';
import { createHistorialService } from './historial.service.js';

export const historialService = createHistorialService({
  repository: createHistorialRepository(db),
});

const actorDependencies = {
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
};

/**
 * El historial es material clinico: lo ven los roles asistenciales y de
 * recepcion del hospital activo. El paciente no entra por aca (tiene su propio
 * endpoint), y el alcance global del SUPER_ADMIN se resuelve con
 * `permitirAlcanceGlobal`. Los administradores no dependen del gate de
 * recepcion: lo resuelve el service.
 */
export const historialRequireActor = createRequireActor(actorDependencies)({
  roles: [
    ROLES.MEDICO,
    ROLES.ENFERMERO,
    ROLES.RECEPCIONISTA,
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
  ],
  hospitalIdQuery: 'hospitalId',
  hospitalIdOpcional: true,
  permitirAlcanceGlobal: true,
});

/**
 * Configuracion del actor de historial para endpoints que reciben el hospital
 * en el body. Se exporta para que los tests de contrato ejerciten exactamente
 * la misma lista de roles y el mismo alcance que corre en produccion.
 */
export const historialOpcionesBody = {
  roles: [
    ROLES.MEDICO,
    ROLES.ENFERMERO,
    ROLES.RECEPCIONISTA,
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
  ],
  hospitalIdBody: 'hospitalId',
  hospitalIdOpcional: true,
  permitirAlcanceGlobal: true,
} satisfies ActorOpciones;

/**
 * Variante para endpoints que reciben el hospital en el body (p. ej.
 * `POST /ia/resumen`). Mismas reglas de rol y alcance que la lectura del
 * historial; el service del historial vuelve a aplicar el gate de recepción.
 */
export const historialRequireActorBody = createRequireActor(actorDependencies)(
  historialOpcionesBody,
);

/**
 * Portal del paciente: la vista activa es `PACIENTE` y no hay hospital. El
 * service obtiene la persona del actor, nunca de un id enviado por el cliente.
 */
export const historialPropioRequireActor = createRequireActor(
  actorDependencies,
)({
  roles: [ROLES.PACIENTE],
});
