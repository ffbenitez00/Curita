import { db, withTransaction } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createTurnoRepository } from './turno.repository.js';
import { createTurnoService } from './turno.service.js';

export const turnoService = createTurnoService({
  repository: createTurnoRepository(db, withTransaction),
});

const requireActor = createRequireActor({
  usuarioRolRepository: createUsuarioRolRepository(db),
  usuarioRepository: createUsuarioRepository(db),
  personaRepository: createPersonaRepository(db),
  pacienteRepository: createPacienteRepository(db),
});

/**
 * Cada ruta de `turno` y `consultorio` declara sobre que hospital opera: en el
 * query para las lecturas y en el body para las escrituras. El middleware lee
 * `hospitalId` de cualquiera de los dos, verifica que el actor tenga asignacion
 * en ese hospital y lo deja en `actor.idHospitalActivo`.
 *
 * El alcance se valida contra las asignaciones, no contra el rol: un
 * SUPER_ADMIN sin asignacion a ese hospital tambien queda fuera.
 */

/** Lectura de turnos y de consultorios: el paciente consulta los suyos. */
export const ROLES_TURNO_LECTURA = [
  ROLES.RECEPCIONISTA,
  ROLES.MEDICO,
  ROLES.PACIENTE,
  ROLES.HOSPITAL_ADMIN,
  ROLES.SUPER_ADMIN,
] as const;

/** Dar de alta un consultorio es administracion. */
export const ROLES_TURNO_ADMIN = [
  ROLES.HOSPITAL_ADMIN,
  ROLES.SUPER_ADMIN,
] as const;

/**
 * Mover el turno por la maquina de estados es una accion del hospital, no del
 * paciente. El plan reutiliza `turnoRequireHospital` (que incluye `PACIENTE`
 * porque `GET /turnos` lo necesita) para esta ruta, y con eso un `PACIENTE`
 * asignado al hospital puede avanzar cualquier turno suyo o ajeno hasta
 * `atendido`. Por eso acá `PACIENTE` queda fuera.
 *
 * Si en el futuro se quiere que el paciente pida su propio turno, conviene una
 * ruta propia que valide que el `idPaciente` sea el del actor, en vez de
 * reincorporarlo como una transicion mas.
 */
export const ROLES_TURNO_ESTADO = [
  ROLES.RECEPCIONISTA,
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.HOSPITAL_ADMIN,
  ROLES.SUPER_ADMIN,
] as const;

/** Una `visita` lleva diagnostico: registrarla es una accion clinica. */
export const ROLES_TURNO_VISITA = [
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.HOSPITAL_ADMIN,
  ROLES.SUPER_ADMIN,
] as const;

export const turnoRequireHospital = requireActor({
  roles: [...ROLES_TURNO_LECTURA],
  hospitalIdQuery: 'hospitalId',
  hospitalIdBody: 'hospitalId',
  permitirAlcanceGlobal: true,
  // Lecturas sin hospital: el portal del paciente agrega todos los hospitales.
  // Las escrituras siguen exigiendo `hospitalId` en el body desde su schema.
  hospitalIdOpcional: true,
});

export const turnoRequireAdmin = requireActor({
  roles: [...ROLES_TURNO_ADMIN],
  permitirAlcanceGlobal: true,
});

export const turnoRequireEstado = requireActor({
  roles: [...ROLES_TURNO_ESTADO],
  hospitalIdQuery: 'hospitalId',
  hospitalIdBody: 'hospitalId',
  permitirAlcanceGlobal: true,
});

export const turnoRequireVisita = requireActor({
  roles: [...ROLES_TURNO_VISITA],
  hospitalIdQuery: 'hospitalId',
  hospitalIdBody: 'hospitalId',
  permitirAlcanceGlobal: true,
});
