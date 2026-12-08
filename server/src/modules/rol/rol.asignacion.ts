import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import type { HospitalRepository } from '../hospital/hospital.repository.js';
import { ROLES } from './rol.constants.js';
import { esRolGlobal } from './rol.jerarquia.js';

export function esSuperAdminGlobal(actor: ActorHospital): boolean {
  return actor.rolesGlobal.includes(ROLES.SUPER_ADMIN);
}

/**
 * Resuelve el ámbito real de una asignación y aplica el alcance hospitalario.
 * Nunca confía en el hospital que manda el cliente:
 *
 * - Un rol global (`SUPER_ADMIN`, `PACIENTE`) no lleva hospital.
 * - Un actor no global opera únicamente en su hospital activo.
 * - Un `SUPER_ADMIN` global elige el hospital y este debe existir.
 *
 * La jerarquía (quién puede otorgar qué) se valida antes, en el service.
 */
export async function resolverAlcanceAsignacion({
  actor,
  rol,
  idHospitalSolicitado,
  hospitalRepository,
}: {
  actor: ActorHospital;
  rol: string;
  idHospitalSolicitado?: string | null;
  hospitalRepository: HospitalRepository;
}): Promise<string | null> {
  if (esRolGlobal(rol)) {
    if (idHospitalSolicitado) {
      throw new AppError(
        422,
        'ROL_GLOBAL_CON_HOSPITAL',
        `El rol ${rol} es global y no puede asociarse a un hospital.`,
      );
    }
    return null;
  }

  if (!esSuperAdminGlobal(actor)) {
    if (!actor.idHospitalActivo) {
      throw new AppError(
        403,
        'HOSPITAL_SIN_ASIGNAR',
        'No tenés un hospital asignado.',
      );
    }
    if (
      idHospitalSolicitado &&
      idHospitalSolicitado !== actor.idHospitalActivo
    ) {
      throw new AppError(
        403,
        'HOSPITAL_NO_PERMITIDO',
        'No tenés autorización para operar en ese hospital.',
      );
    }
    return actor.idHospitalActivo;
  }

  if (!idHospitalSolicitado) {
    throw new AppError(
      422,
      'HOSPITAL_REQUERIDO',
      `El rol ${rol} requiere un hospital.`,
    );
  }
  const existe = await hospitalRepository.existeActivo(idHospitalSolicitado);
  if (!existe) {
    throw new AppError(
      422,
      'HOSPITAL_INVALIDO',
      'El hospital indicado no existe o está dado de baja.',
    );
  }
  return idHospitalSolicitado;
}
