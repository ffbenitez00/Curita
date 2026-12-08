import type { ActorHospital } from '../../lib/auth-context.js';
import {
  calcularFranjas,
  enumerarFechas,
  esPasado,
  hoyGmt3,
  superaTolerancia,
} from '../../lib/fecha-hora.js';
import { AppError } from '../../lib/http-error.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import { ROLES } from '../rol/rol.constants.js';
import type {
  CatalogoTanda,
  ConflictoTurno,
  ConsultorioListado,
  CrearTandaResultado as CrearTandaRepositorioResultado,
  EstadoTurno,
  EstadoTurnoActual,
  ListarTurnoInput,
  PublicarTurnosResultado,
  SlotTanda,
  TurnoDetalle,
  TurnoListado,
  TurnoRepository,
  VisitaListado,
} from './turno.repository.js';
import type {
  ActualizarConsultorioBody,
  AsignarTurnoManualBody,
  BajaTurnosBody,
  CrearConsultorioBody,
  CrearTandaBody,
  CrearTurnoBody,
  ListarTurnosQuery,
  MarcarAusentesBody,
  ListarVisitasQuery,
  PublicarTurnosBody,
  RegistrarEstadoTurnoBody,
  RegistrarVisitaBody,
  SalaEsperaQuery,
  SolicitarTurnoBody,
} from './turno.schemas.js';

const TRANSICIONES: Record<EstadoTurno, EstadoTurno[]> = {
  // El turno inactivo solo puede publicarse (o cancelarse); nunca pasar
  // directo a una reserva sin estar visible para el paciente.
  inactivo: ['disponible', 'cancelado'],
  disponible: ['solicitado', 'cancelado'],
  solicitado: ['en_espera', 'cancelado'],
  en_espera: ['en_atencion', 'cancelado'],
  en_atencion: ['atendido'],
  atendido: [],
  cancelado: [],
  // La ausencia se escribe solo desde la acción masiva de recepción, que
  // revalida el estado dentro de una transacción. No es una transición
  // manual del endpoint de estados.
  ausente: [],
};

// Nombres de constraints generados por drizzle en la migracion 0007.
const FK_TURNO_HOSPITAL = 'turno_id_hospital_hospital_id_fk';
const FK_CONSULTORIO_HOSPITAL = 'consultorio_id_hospital_hospital_id_fk';
const FK_TURNO_MEDICO = 'turno_id_persona_medico_id_persona_fk';
const FK_TURNO_ESPECIALIDAD = 'turno_id_especialidad_especialidad_id_fk';
const FK_TURNO_CONSULTORIO = 'turno_id_consultorio_consultorio_id_fk';
const FK_ESTADO_TURNO = 'estado_turno_id_turno_turno_id_fk';
const FK_ESTADO_USUARIO = 'estado_turno_id_usuario_usuario_id_fk';
const FK_ESTADO_PACIENTE = 'estado_turno_id_paciente_paciente_id_fk';
const FK_VISITA_PACIENTE = 'visita_id_paciente_paciente_id_persona_fk';
const FK_VISITA_ESTADO = 'visita_estado_turno_fk';
const CHECK_HORAS = 'turno_horas_coherentes_check';
const INDICE_CONSULTORIO = 'consultorio_hospital_numero_activo_idx';

/** Tope defensivo para una tanda: evita materializar miles de slots de golpe. */
const MAX_TURNOS_TANDA = 1000;

export type ListarTurnosResultado = {
  filas: TurnoListado[];
  total: number;
};

export type OmitidoTanda = SlotTanda & {
  motivo: ConflictoTurno | 'pasado';
};

export type CrearTandaResultado = {
  creados: number;
  omitidos: OmitidoTanda[];
};

export type BajaTurnosResultado = {
  dadosDeBaja: string[];
  omitidos: { idTurno: string; motivo: string }[];
};

export type TurnoConEstado = {
  turno: TurnoDetalle;
  estado: EstadoTurnoActual | null;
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
  obtener(
    actor: ActorHospital,
    idTurno: string,
    permisos: string[],
  ): Promise<TurnoConEstado>;
  crear(actor: ActorHospital, input: CrearTurnoBody): Promise<{ id: string }>;
  crearTanda(
    actor: ActorHospital,
    input: CrearTandaBody,
  ): Promise<CrearTandaResultado>;
  actualizarConsultorio(
    actor: ActorHospital,
    input: { idTurno: string } & ActualizarConsultorioBody,
  ): Promise<{ actualizado: true }>;
  darDeBaja(
    actor: ActorHospital,
    input: BajaTurnosBody,
  ): Promise<BajaTurnosResultado>;
  /**
   * Publica una seleccion de turnos inactivos. Los que ya no estan inactivos
   * se omiten: nunca se republica un turno tomado, atendido o dado de baja.
   */
  publicarTurnos(
    actor: ActorHospital,
    input: PublicarTurnosBody,
  ): Promise<PublicarTurnosResultado>;
  /**
   * Asignacion manual desde recepcion: un turno `disponible` pasa a
   * `solicitado` con el paciente indicado.
   */
  asignarManual(
    actor: ActorHospital,
    input: AsignarTurnoManualBody,
  ): Promise<EstadoTurnoActual>;
  /**
   * Reserva del portal: el paciente solo puede solicitar turnos para si mismo.
   */
  solicitar(
    actor: ActorHospital,
    input: { idTurno: string } & SolicitarTurnoBody,
  ): Promise<EstadoTurnoActual>;
  /**
   * El paciente cancela su propia solicitud: el turno vuelve a `disponible`
   * para que otro paciente lo tome.
   */
  cancelarSolicitud(
    actor: ActorHospital,
    input: { idTurno: string },
  ): Promise<EstadoTurnoActual>;
  listarVisitas(input: ListarVisitasQuery): Promise<VisitaListado[]>;
  /**
   * Turnos propios del médico para la sala de espera del día, con las
   * atenciones en curso primero.
   */
  listarSalaEspera(
    actor: ActorHospital,
    input: SalaEsperaQuery,
  ): Promise<ListarTurnosResultado>;
  /**
   * Cierra como `ausente` los turnos `solicitado` de la fecha que ya superaron
   * la tolerancia de llegada del hospital. Es la acción operativa de recepción:
   * revalida el estado fila por fila antes de escribir.
   */
  marcarAusentes(
    actor: ActorHospital,
    input: MarcarAusentesBody,
  ): Promise<{ actualizados: string[] }>;
  registrarEstado(
    actor: ActorHospital,
    input: { idTurno: string } & RegistrarEstadoTurnoBody,
  ): Promise<EstadoTurnoActual>;
  registrarVisita(
    actor: ActorHospital,
    input: { idTurno: string } & RegistrarVisitaBody,
  ): Promise<{ id: string }>;
  listarConsultorios(actor: ActorHospital): Promise<ConsultorioListado[]>;
  /**
   * Catálogo para programar tandas. Se resuelve con `turnos.programar` y no
   * con `usuarios.ver`/`profesionales.ver`: recepción puede programar aunque
   * no tenga acceso a esos módulos.
   */
  listarCatalogoTanda(actor: ActorHospital): Promise<CatalogoTanda>;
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

/**
 * Hospital del listado. A diferencia de `hospitalDelActor`, un rol global
 * (`PACIENTE` en su portal, o `SUPER_ADMIN`) puede consultar sin hospital y el
 * repositorio agrega los turnos de todos los hospitales activos.
 */
function hospitalParaListar(actor: ActorHospital): string | undefined {
  if (actor.idHospitalActivo) {
    return actor.idHospitalActivo;
  }

  const puedeAgregar = actor.rolesGlobal.some(
    (rol) => rol === ROLES.PACIENTE || rol === ROLES.SUPER_ADMIN,
  );
  if (!puedeAgregar) {
    throw new AppError(
      403,
      'HOSPITAL_SIN_ASIGNAR',
      'No tenés un hospital seleccionado.',
    );
  }

  return undefined;
}

function errorCrear(error: unknown): never {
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
  if (isForeignKeyViolation(error, FK_TURNO_CONSULTORIO)) {
    throw new AppError(
      400,
      'CONSULTORIO_INVALIDO',
      'El consultorio indicado no existe.',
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

function errorConflicto(conflicto: ConflictoTurno): never {
  if (conflicto === 'medico') {
    throw new AppError(
      409,
      'TURNO_SUPERPUESTO',
      'El profesional ya tiene un turno que se superpone en ese horario.',
    );
  }
  throw new AppError(
    409,
    'CONSULTORIO_OCUPADO',
    'El consultorio ya está ocupado en ese horario.',
  );
}

/**
 * Traduce el resultado de la asignacion a un estado `solicitado`. La
 * transaccion del repositorio es la que decide si el turno sigue libre; aca
 * solo se mapean los motivos a errores HTTP.
 */
async function asignarYPedirEstado(
  repository: TurnoRepository,
  input: {
    idTurno: string;
    idHospital: string;
    idPaciente: string;
    idUsuario: string | null;
  },
): Promise<EstadoTurnoActual> {
  const resultado = await repository.asignarTurno(input);
  if (resultado.asignado) {
    return resultado.estado;
  }

  switch (resultado.motivo) {
    case 'no_encontrado':
      throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
    case 'paciente_invalido':
      throw new AppError(
        400,
        'PACIENTE_INVALIDO',
        'El paciente indicado no existe.',
      );
    case 'estado_no_habilitado':
      throw new AppError(
        409,
        'TURNO_NO_DISPONIBLE',
        'El turno ya no está disponible para asignar.',
      );
  }
}

/**
 * Valida que el medico exista, este habilitado en la especialidad y que el
 * consultorio (si viene) pertenezca al hospital. Devuelve el consultorio
 * normalizado a `string | null`.
 */
async function validarProgramacion(
  repository: TurnoRepository,
  input: {
    idHospital: string;
    idPersona: string;
    idEspecialidad: string;
    idConsultorio?: string | null;
  },
): Promise<string | null> {
  const habilitado = await repository.medicoHabilitado(
    input.idPersona,
    input.idEspecialidad,
  );
  if (!habilitado) {
    throw new AppError(
      409,
      'MEDICO_NO_HABILITADO',
      'El profesional no está habilitado en la especialidad indicada.',
    );
  }

  const idConsultorio = input.idConsultorio ?? null;
  if (
    idConsultorio &&
    !(await repository.consultorioPerteneceA(idConsultorio, input.idHospital))
  ) {
    throw new AppError(
      400,
      'CONSULTORIO_INVALIDO',
      'El consultorio indicado no pertenece al hospital.',
    );
  }

  return idConsultorio;
}

export function createTurnoService({
  repository,
}: {
  repository: TurnoRepository;
}): TurnoService {
  return {
    async listar(actor, input, permisos) {
      // `fecha` es el atajo de un rango de un solo dia.
      const fechaDesde = input.fecha ?? input.fechaDesde;
      const fechaHasta = input.fecha ?? input.fechaHasta;
      if (!fechaDesde || !fechaHasta) {
        throw new AppError(
          400,
          'RANGO_REQUERIDO',
          'Indicá una fecha o un rango de fechas.',
        );
      }
      if (fechaDesde > fechaHasta) {
        throw new AppError(
          400,
          'RANGO_INVALIDO',
          'La fecha desde no puede ser posterior a la fecha hasta.',
        );
      }

      const filtro: ListarTurnoInput = {
        idHospital: hospitalParaListar(actor),
        fechaDesde,
        fechaHasta,
        idPersona: input.idPersona,
        idEspecialidad: input.idEspecialidad,
        idConsultorio: input.idConsultorio,
        estado: input.estado,
        numeroDocumento: input.numeroDocumento,
        orden: input.orden,
        direccion: input.direccion,
        limit: input.porPagina,
        offset: (input.pagina - 1) * input.porPagina,
      };

      // Alcance de fila: `turnos.ver` es el ambito propio (turnos donde el
      // actor es el profesional o el paciente asignado) y `turnos.ver_todos`
      // es el ambito amplio del hospital. Sin `ver_todos` y sin persona no hay
      // fila propia que mostrar: se devuelve vacio sin consultar.
      if (!permisos.includes('turnos.ver_todos')) {
        // El portal del paciente consulta turnos libres de todos los
        // hospitales: `disponible` no tiene paciente y es informacion publica
        // para ese rol. Cualquier otro estado sigue acotado a lo propio.
        const buscaDisponibles =
          actor.roles.includes(ROLES.PACIENTE) && input.estado === 'disponible';

        if (!buscaDisponibles) {
          if (!actor.idPersona) {
            return { filas: [], total: 0 };
          }
          filtro.idPropietario = actor.idPersona;
        }
      }

      return repository.listar(filtro);
    },

    async obtener(actor, idTurno, permisos) {
      const turno = await repository.obtenerTurno(idTurno);
      if (!turno) {
        throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
      }
      exigirHospitalDelTurno(actor, turno.idHospital);

      const estado = await repository.obtenerEstadoActual(idTurno);

      // Mismo alcance de fila que el listado: sin `turnos.ver_todos` solo se
      // puede ver un turno propio (como profesional o como paciente vigente).
      if (
        !permisos.includes('turnos.ver_todos') &&
        turno.idPersona !== actor.idPersona &&
        estado?.idPaciente !== actor.idPersona
      ) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'No tenés autorización para ver este turno.',
        );
      }

      return { turno, estado: estado ?? null };
    },

    async crear(actor, input) {
      const idHospital = hospitalDelActor(actor);

      if (esPasado(input.fecha, input.horaInicio)) {
        throw new AppError(
          400,
          'TURNO_EN_PASADO',
          'No se puede programar un turno en el pasado.',
        );
      }

      const idConsultorio = await validarProgramacion(repository, {
        idHospital,
        idPersona: input.idPersona,
        idEspecialidad: input.idEspecialidad,
        idConsultorio: input.idConsultorio,
      });

      let resultado;
      try {
        resultado = await repository.crear({
          idHospital,
          idPersona: input.idPersona,
          idEspecialidad: input.idEspecialidad,
          idConsultorio,
          fecha: input.fecha,
          horaInicio: input.horaInicio,
          horaFin: input.horaFin,
        });
      } catch (error) {
        errorCrear(error);
      }

      if (resultado.conflicto) {
        errorConflicto(resultado.conflicto);
      }

      return { id: resultado.id };
    },

    async crearTanda(actor, input) {
      const idHospital = hospitalDelActor(actor);

      const franjas = calcularFranjas(input.franja, input.cantidadTurnos);
      if (!franjas) {
        throw new AppError(
          400,
          'FRANJA_INDIVISIBLE',
          'La franja no se puede dividir en esa cantidad de turnos de igual duración.',
        );
      }

      const fechas = enumerarFechas(
        input.dias.desde,
        input.dias.hasta,
        input.dias.diasSemana,
      );
      if (fechas.length === 0) {
        throw new AppError(
          400,
          'TANDA_SIN_FECHAS',
          'El rango no contiene ninguno de los días elegidos.',
        );
      }

      const idConsultorio = await validarProgramacion(repository, {
        idHospital,
        idPersona: input.idPersona,
        idEspecialidad: input.idEspecialidad,
        idConsultorio: input.idConsultorio,
      });

      const slots: SlotTanda[] = fechas.flatMap((fecha) =>
        franjas.map((franja) => ({ fecha, ...franja })),
      );

      if (slots.length > MAX_TURNOS_TANDA) {
        throw new AppError(
          400,
          'TANDA_DEMASIADA_GRANDE',
          `La tanda supera el máximo de ${MAX_TURNOS_TANDA} turnos.`,
        );
      }

      const pasados: OmitidoTanda[] = [];
      const futuros: SlotTanda[] = [];
      for (const slot of slots) {
        if (esPasado(slot.fecha, slot.horaInicio)) {
          pasados.push({ ...slot, motivo: 'pasado' });
        } else {
          futuros.push(slot);
        }
      }

      if (futuros.length === 0) {
        throw new AppError(
          400,
          'TANDA_SIN_TURNOS_FUTUROS',
          'Todos los turnos de la tanda caen en el pasado.',
        );
      }

      let resultado: CrearTandaRepositorioResultado;
      try {
        resultado = await repository.crearTanda({
          idHospital,
          idPersona: input.idPersona,
          idEspecialidad: input.idEspecialidad,
          idConsultorio,
          slots: futuros,
          estadoInicial: input.publicarInmediatamente
            ? 'disponible'
            : 'inactivo',
        });
      } catch (error) {
        errorCrear(error);
      }

      return {
        creados: resultado.creados,
        omitidos: [...pasados, ...resultado.omitidos],
      };
    },

    async actualizarConsultorio(actor, input) {
      const idHospital = hospitalDelActor(actor);

      if (
        input.idConsultorio &&
        !(await repository.consultorioPerteneceA(
          input.idConsultorio,
          idHospital,
        ))
      ) {
        throw new AppError(
          400,
          'CONSULTORIO_INVALIDO',
          'El consultorio indicado no pertenece al hospital.',
        );
      }

      const resultado = await repository.actualizarConsultorio({
        idTurno: input.idTurno,
        idHospital,
        idConsultorio: input.idConsultorio,
      });

      if (resultado.actualizado) {
        return { actualizado: true };
      }

      switch (resultado.motivo) {
        case 'no_encontrado':
          throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
        case 'estado_no_habilitado':
          throw new AppError(
            409,
            'TURNO_ESTADO_NO_HABILITADO',
            'Solo se puede asignar consultorio a un turno disponible o solicitado.',
          );
        case 'medico':
          errorConflicto('medico');
          break;
        case 'consultorio':
          errorConflicto('consultorio');
          break;
      }
    },

    async darDeBaja(actor, input) {
      const idHospital = hospitalDelActor(actor);

      return repository.darDeBaja({
        ids: input.ids,
        idHospital,
        idUsuario: actor.usuarioId,
      });
    },

    async publicarTurnos(actor, input) {
      const idHospital = hospitalDelActor(actor);

      return repository.publicarTurnos({
        ids: input.ids,
        idHospital,
        idUsuario: actor.usuarioId,
      });
    },

    async asignarManual(actor, input) {
      const idHospital = hospitalDelActor(actor);

      return asignarYPedirEstado(repository, {
        idTurno: input.idTurno,
        idHospital,
        idPaciente: input.idPaciente,
        idUsuario: actor.usuarioId,
      });
    },

    async solicitar(actor, input) {
      // El paciente no puede reservar para otra persona aunque conozca el id.
      if (!actor.idPersona || actor.idPersona !== input.idPaciente) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Solo podés solicitar turnos para vos.',
        );
      }

      const idHospital = hospitalDelActor(actor);
      const turno = await repository.obtenerTurno(input.idTurno);
      if (!turno) {
        throw new AppError(404, 'TURNO_NO_ENCONTRADO', 'El turno no existe.');
      }
      exigirHospitalDelTurno(actor, turno.idHospital);

      if (esPasado(turno.fecha, turno.horaInicio)) {
        throw new AppError(
          400,
          'TURNO_EN_PASADO',
          'No se puede solicitar un turno en el pasado.',
        );
      }

      return asignarYPedirEstado(repository, {
        idTurno: input.idTurno,
        idHospital,
        idPaciente: input.idPaciente,
        idUsuario: actor.usuarioId,
      });
    },

    async cancelarSolicitud(actor, input) {
      if (!actor.idPersona) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Solo el paciente puede cancelar su propia solicitud.',
        );
      }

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

      // La cancelación es del propio paciente sobre su solicitud vigente: no
      // alcanza con tener `turnos.cancelar`, hay que ser el paciente asignado.
      if (actual.idPaciente !== actor.idPersona) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Solo podés cancelar tu propia solicitud de turno.',
        );
      }

      if (actual.estado !== 'solicitado') {
        throw new AppError(
          409,
          'TRANSICION_INVALIDA',
          'Solo se puede cancelar una solicitud de turno pendiente.',
        );
      }

      if (esPasado(turno.fecha, turno.horaInicio)) {
        throw new AppError(
          400,
          'TURNO_EN_PASADO',
          'No se puede cancelar un turno que ya pasó.',
        );
      }

      // Vuelve a `disponible` sin paciente: el turno se libera para otro. El
      // estado `solicitado` previo queda en el historial de `estado_turno`.
      return repository.registrarEstado({
        idTurno: input.idTurno,
        idUsuario: actor.usuarioId,
        idPaciente: null,
        estado: 'disponible',
      });
    },

    async listarVisitas(input) {
      return repository.listarVisitas(input);
    },

    async listarSalaEspera(actor, input) {
      if (!actor.idPersona) {
        throw new AppError(
          403,
          'MEDICO_SIN_FICHA',
          'Tu usuario no está asociado a un profesional.',
        );
      }

      const fecha = input.fecha ?? hoyGmt3();
      const resultado = await repository.listar({
        idHospital: hospitalDelActor(actor),
        fechaDesde: fecha,
        fechaHasta: fecha,
        idPersona: actor.idPersona,
        estados: ['en_espera', 'en_atencion'],
        limit: 100,
        offset: 0,
      });

      // La atención en curso va primero; dentro de cada grupo se respeta el
      // orden horario y el id como desempate estable.
      const filas = [...resultado.filas].sort((a, b) => {
        const prioridadA = a.estado === 'en_atencion' ? 0 : 1;
        const prioridadB = b.estado === 'en_atencion' ? 0 : 1;
        return (
          prioridadA - prioridadB ||
          a.horaInicio.localeCompare(b.horaInicio) ||
          a.id.localeCompare(b.id)
        );
      });

      return { filas, total: resultado.total };
    },

    async marcarAusentes(actor, input) {
      const idHospital = hospitalDelActor(actor);

      const [minutosTolerancia, solicitados] = await Promise.all([
        repository.obtenerMinutosTolerancia(idHospital),
        repository.listarSolicitadosDelDia({
          idHospital,
          fecha: input.fecha,
        }),
      ]);

      // La regla es la misma que usa recepción para habilitar el botón: el
      // turno sigue `solicitado` y ya pasó su hora de inicio más la tolerancia.
      const vencidos = solicitados
        .filter((turno) =>
          superaTolerancia(input.fecha, turno.horaInicio, minutosTolerancia),
        )
        .map((turno) => turno.id);

      if (vencidos.length === 0) {
        return { actualizados: [] };
      }

      return {
        actualizados: await repository.marcarAusentes({
          ids: vencidos,
          idHospital,
          idUsuario: actor.usuarioId,
        }),
      };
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

      const iniciaAtencion = input.estado === 'en_atencion';
      const finalizaAtencion = input.estado === 'atendido';

      // Iniciar y finalizar son actos clínicos del profesional asignado al
      // turno. El rol/permiso ya lo garantiza la ruta, pero otro médico del
      // mismo hospital tampoco puede avanzar una atención ajena.
      if (
        (iniciaAtencion || finalizaAtencion) &&
        (!actor.idPersona || turno.idPersona !== actor.idPersona)
      ) {
        throw new AppError(
          403,
          'TURNO_NO_ASIGNADO',
          'Solo el médico asignado al turno puede iniciar o finalizar la atención.',
        );
      }

      // Recepcionar fuera de la ventana del turno no es una transicion valida
      // del negocio: el paciente llego tarde o el turno es de otro dia.
      if (input.estado === 'en_espera') {
        const minutosTolerancia = await repository.obtenerMinutosTolerancia(
          turno.idHospital,
        );
        if (
          superaTolerancia(turno.fecha, turno.horaInicio, minutosTolerancia)
        ) {
          throw new AppError(
            409,
            'TURNO_FUERA_DE_TOLERANCIA',
            minutosTolerancia > 0
              ? `El turno ya superó la tolerancia de ${minutosTolerancia} minutos para recepcionar.`
              : 'El horario del turno ya pasó y el hospital no tiene tolerancia configurada.',
          );
        }
      }

      if (input.estado === 'solicitado' && !input.idPaciente) {
        throw new AppError(
          400,
          'PACIENTE_REQUERIDO',
          'Para solicitar un turno hay que indicar el paciente.',
        );
      }

      // Recepcionar y atender exigen consultorio: el paciente no puede pasar a
      // la sala de espera sin saber dónde se lo va a atender.
      if (
        (input.estado === 'en_espera' || finalizaAtencion) &&
        !turno.idConsultorio
      ) {
        throw new AppError(
          400,
          'CONSULTORIO_REQUERIDO',
          input.estado === 'en_espera'
            ? 'Para recepcionar un turno hay que asignarle un consultorio.'
            : 'Para atender un turno hay que asignarle un consultorio.',
        );
      }

      if (finalizaAtencion) {
        const diagnostico = input.diagnostico?.trim() || null;
        const observacion = input.observacion?.trim() || null;

        // Los checks “sin diagnóstico” / “sin observaciones” del cliente
        // escriben estos textos genéricos. Si ambos quedan así no hay contenido
        // clínico real y la visita no debe cerrarse.
        const sinDiagnostico =
          !diagnostico || diagnostico === 'Sin diagnóstico';
        const sinObservaciones =
          !observacion || observacion === 'Sin observaciones';

        if (sinDiagnostico && sinObservaciones) {
          throw new AppError(
            400,
            'REPORTE_REQUERIDO',
            'Para finalizar la atención cargá un diagnóstico o una observación real.',
          );
        }

        // La transacción vuelve a leer el estado y crea la visita junto con el
        // estado final. El service es la primera barrera; la base y el bloqueo
        // del turno cierran la ventana de concurrencia.
        const resultado = await repository.finalizarAtencion({
          idTurno: input.idTurno,
          idUsuario: actor.usuarioId,
          diagnostico,
          observacion,
        });

        if (!resultado.finalizado) {
          if (resultado.motivo === 'no_encontrado') {
            throw new AppError(
              404,
              'TURNO_NO_ENCONTRADO',
              'El turno no existe.',
            );
          }
          if (resultado.motivo === 'paciente_requerido') {
            throw new AppError(
              409,
              'PACIENTE_REQUERIDO',
              'El turno no tiene un paciente asignado.',
            );
          }
          throw new AppError(
            409,
            'TURNO_NO_EN_ATENCION',
            'El turno ya no está en atención; actualizá la sala de espera.',
          );
        }

        return resultado.estado;
      }

      // El paciente viaja en el estado, no en el turno: si el body no lo manda
      // se conserva el del estado vigente en vez de borrarlo.
      try {
        return await repository.registrarEstado({
          idTurno: input.idTurno,
          idUsuario: actor.usuarioId,
          idPaciente: input.idPaciente ?? actual.idPaciente,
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

      // La finalización atómica ya crea la visita. Este endpoint histórico se
      // mantiene por compatibilidad, pero no puede duplicar el reporte.
      if (await repository.existeVisita(input.idTurno)) {
        throw new AppError(
          409,
          'VISITA_YA_REGISTRADA',
          'El turno ya tiene una visita registrada.',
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

    async listarCatalogoTanda(actor) {
      return repository.listarCatalogoTanda(hospitalDelActor(actor));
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
