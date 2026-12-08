import { db, withTransaction } from '../../db.js';
import {
  createRequireActor,
  type ActorOpciones,
} from '../../middleware/authorize.js';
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

const requireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
});

/**
 * Configuracion de autorizacion del catalogo. Se exporta para que los tests de
 * contrato ejerzan exactamente la misma lista de roles que corre en produccion.
 *
 * El catalogo no se acota por hospital porque `farmaco` no tiene `id_hospital`:
 * es global.
 */
export const farmacoOpciones = {
  // Alta de farmacos, principios activos y excipientes: la farmacia del
  // hospital y los administradores.
  admin: {
    roles: [ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN, ROLES.FARMACEUTA],
    permitirAlcanceGlobal: true,
  },
  // Edicion y baja del catalogo: solo SUPER_ADMIN global.
  adminGlobal: {
    rolGlobal: [ROLES.SUPER_ADMIN],
    permitirAlcanceGlobal: true,
  },
} satisfies Record<string, ActorOpciones>;

export const farmacoRequireAdmin = requireActor(farmacoOpciones.admin);
export const farmacoRequireAdminGlobal = requireActor(
  farmacoOpciones.adminGlobal,
);
