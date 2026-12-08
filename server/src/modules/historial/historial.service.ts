import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import { ROLES } from '../rol/rol.constants.js';
import type {
  AlcanceHistorial,
  HistorialPaciente,
  HistorialRepository,
} from './historial.repository.js';

const ROLES_ADMIN = new Set<string>([ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN]);

export interface HistorialService {
  /**
   * Historial clinico del paciente para staff. Los administradores no dependen
   * de la recepcion; los roles asistenciales si (el paciente tiene que haber
   * pasado por recepcion en el hospital activo).
   */
  obtener(
    actor: ActorHospital,
    idPersona: string,
    alcance?: AlcanceHistorial,
  ): Promise<HistorialPaciente>;
  /**
   * Historial del propio paciente. No depende de un hospital activo ni de un
   * turno vigente: el alcance sale de `actor.idPersona`.
   */
  obtenerPropio(actor: ActorHospital): Promise<HistorialPaciente>;
}

export function createHistorialService({
  repository,
}: {
  repository: HistorialRepository;
}): HistorialService {
  async function obtenerPropio(
    actor: ActorHospital,
  ): Promise<HistorialPaciente> {
    if (!actor.idPersona) {
      throw new AppError(
        403,
        'PACIENTE_SIN_FICHA',
        'Tu usuario no está asociado a un paciente.',
      );
    }

    const historial = await repository.obtener(actor.idPersona, 'clinico');
    if (!historial) {
      throw new AppError(
        404,
        'PACIENTE_NO_ENCONTRADO',
        'El paciente no existe o no está activo.',
      );
    }
    return historial;
  }

  return {
    async obtener(actor, idPersona, alcance = 'clinico') {
      const esAdmin = actor.roles.some((rol) => ROLES_ADMIN.has(rol));

      if (alcance === 'completo' && !esAdmin) {
        throw new AppError(
          403,
          'ALCANCE_NO_PERMITIDO',
          'No tenés permiso para ver el historial completo.',
        );
      }

      if (!esAdmin) {
        const idHospital = actor.idHospitalActivo;
        if (!idHospital) {
          throw new AppError(
            403,
            'HOSPITAL_SIN_ASIGNAR',
            'Elegí un hospital para ver el historial.',
          );
        }

        const habilitado = await repository.tieneTurnoHabilitante(
          idPersona,
          idHospital,
        );
        if (!habilitado) {
          throw new AppError(
            403,
            'HISTORIAL_NO_HABILITADO',
            'El historial solo está disponible con el paciente recepcionado en este hospital.',
          );
        }
      }

      const historial = await repository.obtener(idPersona, alcance);
      if (!historial) {
        throw new AppError(
          404,
          'PACIENTE_NO_ENCONTRADO',
          'El paciente no existe o no está activo.',
        );
      }
      return historial;
    },

    obtenerPropio,
  };
}
