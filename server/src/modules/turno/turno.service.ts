import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type {
  ConsultorioListado,
  EstadoTurno,
  EstadoTurnoActual,
  ListarTurnoInput,
  TurnoListado,
  TurnoRepository,
} from './turno.repository.js';
import type {
  CrearConsultorioBody,
  CrearTurnoBody,
  ListarTurnosQuery,
  RegistrarEstadoTurnoBody,
  RegistrarVisitaBody,
} from './turno.schemas.js';

const TRANSICIONES: Record<EstadoTurno, EstadoTurno[]> = {
  disponible: ['solicitado', 'cancelado'],
  solicitado: ['en_espera', 'cancelado'],
  en_espera: ['en_atencion', 'cancelado'],
  en_atencion: ['atendido'],
  atendido: [],
  cancelado: [],
};

// Nombres de constraints generados por drizzle en la migracion 0007.
const FK_TURNO_HOSPITAL = 'turno_id_hospital_hospital_id_fk';
const FK_CONSULTORIO_HOSPITAL = 'consultorio_id_hospital_hospital_id_fk';
const FK_TURNO_MEDICO = 'turno_id_persona_medico_id_persona_fk';
const FK_TURNO_ESPECIALIDAD = 'turno_id_especialidad_especialidad_id_fk';
const FK_ESTADO_TURNO = 'estado_turno_id_turno_turno_id_fk';
const FK_ESTADO_USUARIO = 'estado_turno_id_usuario_usuario_id_fk';
const FK_ESTADO_PACIENTE = 'estado_turno_id_paciente_paciente_id_persona_fk';
const FK_ESTADO_CONSULTORIO = 'estado_turno_id_consultorio_consultorio_id_fk';
const FK_VISITA_PACIENTE = 'visita_id_paciente_paciente_id_persona_fk';
const FK_VISITA_ESTADO = 'visita_estado_turno_fk';
const CHECK_HORAS = 'turno_horas_coherentes_check';
const INDICE_CONSULTORIO = 'consultorio_hospital_numero_activo_idx';

export type ListarTurnosResultado = {
  filas: TurnoListado[];
  total: number;
};

export interface TurnoService {
  listar(
    actor: ActorHospital,
    input: ListarTurnosQuery,
    /**
     * Permisos resueltos del actor (`res.locals.permisos`): con
     * `turnos.ver_todos` ve todo el hospital; con solo `turnos.ver` ve sus
     * filas propias.
     */
    permisos: string[],
  ): Promise<ListarTurnosResultado>;
  crear(actor: ActorHospital, input: CrearTurnoBody): Promise<{ id: string }>;
  registrarEstado(
    actor: ActorHospital,
    input: { idTurno: string } & RegistrarEstadoTurnoBody,
  ): Promise<EstadoTurnoActual>;
  registrarVisita(
    actor: ActorHospital,
    input: { idTurno: string } & RegistrarVisitaBody,
  ): Promise<{ id: string }>;
  listarConsultorios(actor: ActorHospital): Promise<ConsultorioListado[]>;
  crearConsultorio(
    actor: ActorHospital,
    input: CrearConsultorioBody,
  ): Promise<{ id: string }>;
}

/**
 * El hospital sale siempre de `actor.idHospitalActivo`, que es el valor que el
 * middleware ya verifico contra las asignaciones del actor. Usar el `hospitalId`
 * del body o del query dejaria una ventana: el middleware valida uno y el
 * servicio usaria el otro.
 */
function hospitalDelActor(actor: ActorHospital): string {
  if (!actor.idHospitalActivo) {
    throw new AppError(
      403,
      'HOSPITAL_SIN_ASIGNAR',
      'No tenés un hospital seleccionado.',
    );
  }
  return actor.idHospitalActivo;
}

export function createTurnoService({
  repository,
}: {
  repository: TurnoRepository;
}): TurnoService {
  return {
    async listar(actor, input, permisos) {
      const filtro: ListarTurnoInput = {
        idHospital: hospitalDelActor(actor),
        fecha: input.fecha,
        idPersona: input.idPersona,
        idEspecialidad: input.idEspecialidad,
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
      };

      // Alcance de fila: `turnos.ver` es el ambito propio (turnos donde el
      // actor es el profesional o el paciente asignado) y `turnos.ver_todos`
      // es el ambito amplio del hospital. Sin `ver_todos` y sin persona no hay
      // fila propia que mostrar: se devuelve vacio sin consultar.
      if (!permisos.includes('turnos.ver_todos')) {
        if (!actor.idPersona) {
          return { filas: [], total: 0 };
        }
        filtro.idPropietario = actor.idPersona;
      }

      return repository.listar(filtro);
    },

    async crear(actor, input) {
      let resultado;
      try {
        resultado = await repository.crear({
          idHospital: hospitalDelActor(actor),
          idPersona: input.idPersona,
          idEspecialidad: input.idEspecialidad,
          fecha: input.fecha,
          horaInicio: input.horaInicio,
          horaFin: input.horaFin,
        });
      } catch (error) {
        if (isForeignKeyViolation(error, FK_TURNO_MEDICO)) {
          throw new AppError(
            400,
            'MEDICO_INVALIDO',
            'La persona indicada no está registrada como médico.',
          );
        }
        if (isForeignKeyViolation(error, FK_TURNO_ESPECIALIDAD)) {
          throw new AppError(
            400,
            'ESPECIALIDAD_INVALIDA',
            'La especialidad indicada no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_TURNO_HOSPITAL)) {
          throw new AppError(
            400,
            'HOSPITAL_INVALIDO',
            'El hospital indicado no existe.',
          );
        }
        // La `.refine` del schema ya lo cubre, pero si alguien usa el servicio
        // directo el check de la base sigue siendo la ultima linea.
        if (isCheckViolation(error, CHECK_HORAS)) {
          throw new AppError(
            400,
            'HORAS_INCOHERENTES',
            'La hora de fin debe ser posterior a la de inicio.',
          );
        }
        throw error;
      }

      if (resultado.superpuesto) {
        throw new AppError(
          409,
          'TURNO_SUPERPUESTO',
          'El profesional ya tiene un turno que se superpone en ese horario.',
        );
      }

      return { id: resultado.id };
    },

    async registrarEstado(actor, input) {
      const turno = await repository.obtenerTurno(input.idTurno);
      if (!turno) {
        throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
      }
      exigirHospitalDelTurno(actor, turno.idHospital);

      const actual = await repository.obtenerEstadoActual(input.idTurno);
      if (!actual) {
        throw new AppError(
          404,
          'TURNO_NO_ENCONTRADO',
          'El turno no existe o no tiene estados.',
        );
      }

      if (!TRANSICIONES[actual.estado].includes(input.estado)) {
        throw new AppError(
          409,
          'TRANSICION_INVALIDA',
          `No se puede pasar de "${actual.estado}" a "${input.estado}".`,
        );
      }

      if (input.estado === 'solicitado' && !input.idPaciente) {
        throw new AppError(
          400,
          'PACIENTE_REQUERIDO',
          'Para solicitar un turno hay que indicar el paciente.',
        );
      }

      if (input.estado === 'atendido' && !input.idConsultorio) {
        throw new AppError(
          400,
          'CONSULTORIO_REQUERIDO',
          'Para atender un turno hay que indicar el consultorio.',
        );
      }

      // El paciente y el consultorio viajan en el estado, no en el turno: si
      // el body no los manda se conserva los del estado vigente en vez de
      // borrarlos.
      try {
        return await repository.registrarEstado({
          idTurno: input.idTurno,
          idUsuario: actor.usuarioId,
          idPaciente: input.idPaciente ?? actual.idPaciente,
          idConsultorio: input.idConsultorio ?? actual.idConsultorio,
          estado: input.estado,
        });
      } catch (error) {
        if (isForeignKeyViolation(error, FK_ESTADO_TURNO)) {
          throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
        }
        if (isForeignKeyViolation(error, FK_ESTADO_PACIENTE)) {
          throw new AppError(
            400,
            'PACIENTE_INVALIDO',
            'El paciente indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_ESTADO_CONSULTORIO)) {
          throw new AppError(
            400,
            'CONSULTORIO_INVALIDO',
            'El consultorio indicado no existe.',
          );
        }
        // `id_usuario` sale del actor: solo falla si se borro entre el login y
        // el insert.
        if (isForeignKeyViolation(error, FK_ESTADO_USUARIO)) {
          throw new AppError(
            401,
            'USUARIO_INVALIDO',
            'Tu usuario ya no está activo.',
          );
        }
        throw error;
      }
    },

    async registrarVisita(actor, input) {
      const turno = await repository.obtenerTurno(input.idTurno);
      if (!turno) {
        throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
      }
      exigirHospitalDelTurno(actor, turno.idHospital);

      const estado = await repository.obtenerEstado({
        idTurno: input.idTurno,
        numero: input.numeroEstadoTurno,
      });

      if (!estado) {
        throw new AppError(
          409,
          'ESTADO_TURNO_INVALIDO',
          'El estado de turno indicado no existe.',
        );
      }

      if (estado.estado !== 'atendido') {
        throw new AppError(
          409,
          'VISITA_NO_ATENDIDA',
          'Solo se puede registrar una visita sobre un turno atendido.',
        );
      }

      // Una visita cuelga de un estado concreto, asi que tiene que ser la del
      // paciente que ocupo ese turno.
      if (estado.idPaciente !== input.idPaciente) {
        throw new AppError(
          409,
          'PACIENTE_NO_COINCIDE',
          'El paciente no coincide con el del estado de turno.',
        );
      }

      try {
        return await repository.registrarVisita({
          idPaciente: input.idPaciente,
          idTurno: input.idTurno,
          numeroEstadoTurno: input.numeroEstadoTurno,
          observacion: input.observacion ?? null,
          diagnostico: input.diagnostico ?? null,
        });
      } catch (error) {
        if (isForeignKeyViolation(error, FK_VISITA_ESTADO)) {
          throw new AppError(
            409,
            'ESTADO_TURNO_INVALIDO',
            'El estado de turno indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_VISITA_PACIENTE)) {
          throw new AppError(
            400,
            'PACIENTE_INVALIDO',
            'El paciente indicado no existe.',
          );
        }
        throw error;
      }
    },

    async listarConsultorios(actor) {
      return repository.listarConsultorios(hospitalDelActor(actor));
    },

    async crearConsultorio(actor, input) {
      try {
        return await repository.crearConsultorio({
          idHospital: hospitalDelActor(actor),
          numero: input.numero,
        });
      } catch (error) {
        // El numero es unico por hospital entre consultorios activos.
        if (isUniqueViolation(error, INDICE_CONSULTORIO)) {
          throw new AppError(
            409,
            'CONSULTORIO_DUPLICADO',
            'Ya existe un consultorio con ese número en el hospital.',
          );
        }
        if (isForeignKeyViolation(error, FK_CONSULTORIO_HOSPITAL)) {
          throw new AppError(
            400,
            'HOSPITAL_INVALIDO',
            'El hospital indicado no existe.',
          );
        }
        throw error;
      }
    },
  };
}

/**
 * El turno tiene que ser del hospital sobre el que el actor esta operando. Sin
 * esto un profesional de un hospital podria cambiar el estado de turnos de otro.
 */
function exigirHospitalDelTurno(
  actor: ActorHospital,
  idHospital: string,
): void {
  if (actor.idHospitalActivo && actor.idHospitalActivo !== idHospital) {
    throw new AppError(
      403,
      'HOSPITAL_NO_PERMITIDO',
      'El turno no pertenece al hospital seleccionado.',
    );
  }
}
