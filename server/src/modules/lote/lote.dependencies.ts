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
 * Configuracion de autorizacion de las rutas de lote/receta, por tipo de
 * operacion. Se exporta para que los tests de contrato ejerzan exactamente la
 * misma lista de roles y el mismo alcance de hospital que corre en produccion.
 */
export const loteOpciones = {
  /**
   * Cada ruta declara sobre que hospital opera: en el query para las lecturas
   * y en el body para las escrituras. El middleware verifica que el actor
   * tenga asignacion en ese hospital y lo deja en `actor.idHospitalActivo`.
   *
   * El alcance se valida contra las asignaciones, no contra el rol: un
   * SUPER_ADMIN sin asignacion a ese hospital tambien queda fuera.
   */
  hospital: {
    roles: [
      ROLES.RECEPCIONISTA,
      ROLES.MEDICO,
      ROLES.ENFERMERO,
      ROLES.PACIENTE,
      ROLES.HOSPITAL_ADMIN,
      ROLES.SUPER_ADMIN,
      ROLES.FARMACEUTA,
    ],
    hospitalIdQuery: 'hospitalId',
    hospitalIdBody: 'hospitalId',
    permitirAlcanceGlobal: true,
  },
  /**
   * `GET /recetas`: listado del sistema, no el portal del paciente ni el de
   * emisiones propias. Solo roles con `recetas.ver_todos` pueden entrar; el
   * médico usa `/recetas/emitidas` y el paciente `/recetas/mias`. Permite omitir
   * hospitalId en la dispensación cross-hospital con `idPaciente` explícito.
   */
  recetasTodas: {
    roles: [ROLES.SUPER_ADMIN, ROLES.FARMACEUTA, ROLES.AUDITOR],
    hospitalIdQuery: 'hospitalId',
    hospitalIdBody: 'hospitalId',
    hospitalIdOpcional: true,
    permitirAlcanceGlobal: true,
  },
  // Alta de stock: lo hace la farmacia del hospital, no un profesional.
  admin: {
    roles: [ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN, ROLES.FARMACEUTA],
    hospitalIdQuery: 'hospitalId',
    hospitalIdBody: 'hospitalId',
    // En las rutas reales `requireHospital` ya valida el hospital; este gate
    // solo decide el rol y usa la vista activa si no viene explicito.
    hospitalIdOpcional: true,
    permitirAlcanceGlobal: true,
  },
  // Operaciones de farmacia: dispensación y cambios de estado de stock o de receta.
  operacionFarmacia: {
    roles: [
      ROLES.HOSPITAL_ADMIN,
      ROLES.SUPER_ADMIN,
      ROLES.MEDICO,
      ROLES.ENFERMERO,
      ROLES.FARMACEUTA,
    ],
    hospitalIdQuery: 'hospitalId',
    hospitalIdBody: 'hospitalId',
    hospitalIdOpcional: true,
    permitirAlcanceGlobal: true,
  },
  // Prescribir: `receta.id_persona` referencia `medico.id_persona`.
  medico: {
    roles: [ROLES.MEDICO, ROLES.SUPER_ADMIN],
    hospitalIdQuery: 'hospitalId',
    hospitalIdBody: 'hospitalId',
    permitirAlcanceGlobal: true,
  },
  /**
   * Lectura de una receta puntual (`GET /recetas/:id`): no viaja `hospitalId`
   * en query ni body, asi que el hospital activo sale de la asignacion del
   * actor (null si no tiene, p. ej. un PACIENTE) y el service acota el alcance
   * con `exigirHospital` + alcance de fila por permiso.
   *
   * Incluye FARMACEUTA y AUDITOR, que leen recetas (`recetas.ver_todos` /
   * `recetas.ver`) y son los que imprimen la receta al dispensarla.
   */
  receta: {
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
  },
} satisfies Record<string, ActorOpciones>;

export const loteRequireHospital = requireActor(loteOpciones.hospital);
export const loteRequireRecetasTodas = requireActor(loteOpciones.recetasTodas);
export const loteRequireAdmin = requireActor(loteOpciones.admin);
export const loteRequireOperacionFarmacia = requireActor(
  loteOpciones.operacionFarmacia,
);
export const loteRequireMedico = requireActor(loteOpciones.medico);
export const loteRequireReceta = requireActor(loteOpciones.receta);
