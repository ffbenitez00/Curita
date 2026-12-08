import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  sql,
} from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  consultorio,
  especialidad,
  estadoTurno,
  hospital,
  medico,
  medicoEspecialidad,
  paciente,
  persona,
  rol,
  turno,
  usuario,
  usuarioRol,
  visita,
} from '../../db/schema/index.js';
import { estadoTurnoEnum } from '../../db/schema/turno.js';
import { logoUrlSql } from '../hospital/hospital.logo.js';

export type EstadoTurno = (typeof estadoTurnoEnum.enumValues)[number];

/**
 * Estado con el que nace un turno. Vive en el repositorio porque es el valor
 * que se inserta en `estado_turno` al crearlo.
 */
export const ESTADO_INICIAL_TURNO: EstadoTurno = 'disponible';

/**
 * Estados sobre los que se permite dar de baja un turno. Un turno que ya
 * empezo a atenderse conserva su historial. `inactivo` entra: una tanda
 * programada pero no publicada tambien se puede descartar.
 */
export const ESTADOS_BAJA_TURNO: readonly EstadoTurno[] = [
  'inactivo',
  'disponible',
  'solicitado',
];

export type EstadoTurnoActual = {
  numero: number;
  estado: EstadoTurno;
  idUsuario: string | null;
  idPaciente: string | null;
  fecha: Date;
};

/** Estado vigente enriquecido con la identidad del paciente (para el listado). */
type EstadoVigenteListado = EstadoTurnoActual & {
  pacienteNombre: string | null;
  pacienteApellido: string | null;
  pacienteNumeroDocumento: number | null;
};

export type TurnoListado = {
  id: string;
  /** Hospital del turno: el portal lo usa para solicitar y para el comprobante. */
  idHospital: string;
  hospitalNombre: string;
  /** URL opaca del logo del hospital; `null` si no tiene. */
  hospitalLogoUrl: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio: string | null;
  /**
   * Estado vigente. Es null si el turno no tiene estados activos: no deberia
   * ocurrir porque `crear` inserta el inicial en la misma transaccion.
   */
  estado: EstadoTurno | null;
  idPaciente: string | null;
  /**
   * Datos de presentacion resueltos por join, para que recepcion y el portal
   * del paciente no dependan de permisos de usuarios o profesionales: el propio
   * listado trae el medico, la especialidad y el consultorio.
   */
  medicoNombre: string;
  medicoApellido: string;
  especialidadNombre: string;
  /** Numero del consultorio asignado; null si el turno no tiene. */
  consultorioNumero: number | null;
  /** Datos del paciente del estado vigente; null si el turno esta libre. */
  pacienteNombre: string | null;
  pacienteApellido: string | null;
  pacienteNumeroDocumento: number | null;
  /** Minutos de tolerancia configurados en el hospital del turno. */
  minutosTolerancia: number;
};

export type TurnoDetalle = {
  id: string;
  idHospital: string;
  hospitalNombre: string;
  /** URL opaca del logo del hospital; `null` si no tiene. */
  hospitalLogoUrl: string | null;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  medicoNombre: string;
  medicoApellido: string;
  especialidadNombre: string;
  consultorioNumero: number | null;
};

export type ListarTurnoInput = {
  /**
   * Hospital a filtrar. Ausente = todos los hospitales activos (solo para el
   * portal del paciente global y el SUPER_ADMIN global).
   */
  idHospital?: string;
  fechaDesde: string;
  fechaHasta: string;
  idPersona?: string;
  idEspecialidad?: string;
  idConsultorio?: string;
  estado?: EstadoTurno;
  /**
   * Filtra por cualquiera de varios estados vigentes. Lo usa la sala de espera
   * para traer en una sola consulta los turnos `en_espera` y `en_atencion`.
   */
  estados?: EstadoTurno[];
  /** Filtra por el DNI del paciente asignado al estado vigente. */
  numeroDocumento?: number;
  /** Orden opcional por fecha (Mis turnos). */
  orden?: 'fecha';
  direccion?: 'asc' | 'desc';
  /**
   * Alcance propio (`turnos.ver` sin `turnos.ver_todos`): solo los turnos en
   * los que la persona figura como profesional del turno o como paciente del
   * estado vigente.
   */
  idPropietario?: string;
  limit: number;
  offset: number;
};

export type CrearTurnoInput = {
  idHospital: string;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

export type ConflictoTurno = 'medico' | 'consultorio';

/**
 * `id: null` cuando el medico o el consultorio ya tienen un turno que se
 * superpone. La superposicion se detecta **dentro** de la transaccion de
 * `crear`: consultarla antes desde el servicio deja pasar dos requests
 * concurrentes.
 */
export type CrearTurnoResultado =
  { id: string; conflicto: null } | { id: null; conflicto: ConflictoTurno };

export type SlotTanda = {
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

export type CrearTandaInput = {
  idHospital: string;
  idPersona: string;
  idEspecialidad: string;
  idConsultorio: string | null;
  slots: SlotTanda[];
  /** `inactivo` deja la tanda oculta hasta que se publique. */
  estadoInicial?: EstadoTurno;
};

export type OmitidoTanda = SlotTanda & { motivo: ConflictoTurno };

export type CrearTandaResultado = {
  creados: number;
  omitidos: OmitidoTanda[];
};

export type ActualizarConsultorioInput = {
  idTurno: string;
  idHospital: string;
  idConsultorio: string | null;
};

export type ActualizarConsultorioResultado =
  | { actualizado: true }
  | {
      actualizado: false;
      motivo: 'no_encontrado' | 'estado_no_habilitado' | ConflictoTurno;
    };

export type BajaTurnosInput = {
  ids: string[];
  idHospital: string;
  idUsuario: string | null;
};

export type OmitidoBaja = {
  idTurno: string;
  motivo: 'no_encontrado' | 'estado_no_habilitado';
};

export type BajaTurnosResultado = {
  dadosDeBaja: string[];
  omitidos: OmitidoBaja[];
};

export type PublicarTurnosInput = {
  ids: string[];
  idHospital: string;
  idUsuario: string | null;
};

export type OmitidoPublicacion = {
  idTurno: string;
  motivo: 'no_encontrado' | 'estado_no_habilitado';
};

export type PublicarTurnosResultado = {
  publicados: string[];
  omitidos: OmitidoPublicacion[];
};

export type AsignarTurnoInput = {
  idTurno: string;
  idHospital: string;
  idPaciente: string;
  idUsuario: string | null;
};

export type AsignarTurnoResultado =
  | { asignado: true; estado: EstadoTurnoActual }
  | {
      asignado: false;
      motivo: 'no_encontrado' | 'estado_no_habilitado' | 'paciente_invalido';
    };

/** Turno `solicitado` de un día, insumo para evaluar ausencias. */
export type TurnoSolicitadoDelDia = {
  id: string;
  horaInicio: string;
};

export type ListarVisitasInput = {
  idPaciente?: string;
  idTurno?: string;
  limite: number;
};

/** Visita con el contexto del turno y del profesional que la atendio. */
export type VisitaListado = {
  id: string;
  idPaciente: string;
  idTurno: string;
  numeroEstadoTurno: number;
  observacion: string | null;
  diagnostico: string | null;
  fechaAlta: Date;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  medicoNombre: string;
  medicoApellido: string;
  especialidadNombre: string;
};

export type RegistrarVisitaInput = {
  idPaciente: string;
  idTurno: string;
  numeroEstadoTurno: number;
  observacion: string | null;
  diagnostico: string | null;
};

/**
 * Finalización atómica: inserta el estado `atendido` y la `visita` en la misma
 * transacción, bloqueando el turno para que dos requests no la dupliquen.
 */
export type FinalizarAtencionInput = {
  idTurno: string;
  idUsuario: string | null;
  diagnostico: string | null;
  observacion: string | null;
};

export type FinalizarAtencionResultado =
  | { finalizado: true; estado: EstadoTurnoActual }
  | {
      finalizado: false;
      motivo: 'no_encontrado' | 'estado_no_habilitado' | 'paciente_requerido';
    };

export type ConsultorioListado = {
  id: string;
  numero: number;
  idHospital: string;
};

/** Médico que puede recibir una tanda, con las especialidades que ejerce. */
export type MedicoTandaListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  especialidadIds: string[];
};

export type EspecialidadListado = {
  id: string;
  nombre: string;
};

export type CatalogoTanda = {
  medicos: MedicoTandaListado[];
  especialidades: EspecialidadListado[];
};

/**
 * Lo inyecta `turno.dependencies.ts` para que el repositorio no abra conexiones
 * por su cuenta. Mismo contrato que el de `profesional` y `estudio`.
 */
export type TransactionRunner = <T>(
  fn: (tx: Executor) => Promise<T>,
) => Promise<T>;

export interface TurnoRepository {
  listar(
    input: ListarTurnoInput,
  ): Promise<{ filas: TurnoListado[]; total: number }>;
  crear(input: CrearTurnoInput): Promise<CrearTurnoResultado>;
  crearTanda(input: CrearTandaInput): Promise<CrearTandaResultado>;
  actualizarConsultorio(
    input: ActualizarConsultorioInput,
  ): Promise<ActualizarConsultorioResultado>;
  darDeBaja(input: BajaTurnosInput): Promise<BajaTurnosResultado>;
  publicarTurnos(input: PublicarTurnosInput): Promise<PublicarTurnosResultado>;
  /**
   * Turnos que hoy siguen `solicitado` en un día y hospital. El service los
   * cruza con la tolerancia para decidir cuáles quedaron ausentes.
   */
  listarSolicitadosDelDia(input: {
    idHospital: string;
    fecha: string;
  }): Promise<TurnoSolicitadoDelDia[]>;
  /**
   * Pasa a `ausente` solo los ids indicados que sigan `solicitado`, en una
   * transacción. Devuelve los que efectivamente cambiaron de estado.
   */
  marcarAusentes(input: {
    ids: string[];
    idHospital: string;
    idUsuario: string | null;
  }): Promise<string[]>;
  asignarTurno(input: AsignarTurnoInput): Promise<AsignarTurnoResultado>;
  pacienteExiste(idPersona: string): Promise<boolean>;
  obtenerMinutosTolerancia(idHospital: string): Promise<number>;
  listarVisitas(input: ListarVisitasInput): Promise<VisitaListado[]>;
  registrarEstado(input: {
    idTurno: string;
    idUsuario: string | null;
    idPaciente: string | null;
    estado: EstadoTurno;
  }): Promise<EstadoTurnoActual>;
  obtenerEstadoActual(idTurno: string): Promise<EstadoTurnoActual | undefined>;
  obtenerEstado(input: {
    idTurno: string;
    numero: number;
  }): Promise<EstadoTurnoActual | undefined>;
  obtenerTurno(idTurno: string): Promise<TurnoDetalle | undefined>;
  medicoHabilitado(idPersona: string, idEspecialidad: string): Promise<boolean>;
  consultorioPerteneceA(
    idConsultorio: string,
    idHospital: string,
  ): Promise<boolean>;
  registrarVisita(input: RegistrarVisitaInput): Promise<{ id: string }>;
  existeVisita(idTurno: string): Promise<boolean>;
  finalizarAtencion(
    input: FinalizarAtencionInput,
  ): Promise<FinalizarAtencionResultado>;
  listarConsultorios(idHospital: string): Promise<ConsultorioListado[]>;
  /** Catálogo de la tanda: médicos del hospital y especialidades activas. */
  listarCatalogoTanda(idHospital: string): Promise<CatalogoTanda>;
  crearConsultorio(input: {
    idHospital: string;
    numero: number;
  }): Promise<{ id: string }>;
}

function condicionesListado(
  filtro: Omit<ListarTurnoInput, 'limit' | 'offset'>,
): SQL {
  const condiciones: SQL[] = [
    gte(turno.fecha, filtro.fechaDesde),
    lte(turno.fecha, filtro.fechaHasta),
    isNull(turno.fechaBaja),
  ];

  if (filtro.idHospital) {
    condiciones.push(eq(turno.idHospital, filtro.idHospital));
  } else {
    // Sin hospital explicito (portal del paciente) solo cuentan los hospitales
    // activos. Va como EXISTS para que tambien sirva al `count`, que no une
    // `hospital`.
    condiciones.push(sql`EXISTS (
      SELECT 1
      FROM hospital h
      WHERE h.id = turno.id_hospital
        AND h.fecha_baja IS NULL
    )`);
  }

  if (filtro.idPersona) {
    condiciones.push(eq(turno.idPersona, filtro.idPersona));
  }
  if (filtro.idEspecialidad) {
    condiciones.push(eq(turno.idEspecialidad, filtro.idEspecialidad));
  }
  if (filtro.idConsultorio) {
    condiciones.push(eq(turno.idConsultorio, filtro.idConsultorio));
  }
  if (filtro.numeroDocumento !== undefined) {
    const documento = filtro.numeroDocumento;
    // El DNI pertenece al paciente del estado vigente, no al profesional.
    condiciones.push(sql`EXISTS (
      SELECT 1
      FROM estado_turno e
      JOIN paciente p ON p.id_persona = e.id_paciente
      JOIN persona pe ON pe.id = p.id_persona
      WHERE e.id_turno = turno.id
        AND e.fecha_baja IS NULL
        AND pe.numero_documento = ${documento}
        AND e.numero = (
          SELECT max(e2.numero)
          FROM estado_turno e2
          WHERE e2.id_turno = turno.id
            AND e2.fecha_baja IS NULL
        )
    )`);
  }
  if (filtro.idPropietario) {
    const id = filtro.idPropietario;
    // Propio = la persona es el profesional del turno o el paciente del estado
    // vigente (el de mayor numero entre los activos). El fragmento lleva sus
    // propios parentesis: sin ellos el `OR` se combina con los `AND` de la
    // clausula y dejaria pasar turnos ajenos.
    condiciones.push(sql`(
      turno.id_persona = ${id}
      OR EXISTS (
        SELECT 1
        FROM estado_turno e
        WHERE e.id_turno = turno.id
          AND e.id_paciente = ${id}
          AND e.fecha_baja IS NULL
          AND e.numero = (
            SELECT max(e2.numero)
            FROM estado_turno e2
            WHERE e2.id_turno = turno.id
              AND e2.fecha_baja IS NULL
          )
      )
    )`);
  }
  if (filtro.estado) {
    const estado = filtro.estado;
    // Mismo criterio que `idPropietario`: el estado vigente es el de mayor
    // numero entre los activos.
    condiciones.push(sql`EXISTS (
      SELECT 1
      FROM estado_turno e
      WHERE e.id_turno = turno.id
        AND e.estado = ${estado}
        AND e.fecha_baja IS NULL
        AND e.numero = (
          SELECT max(e2.numero)
          FROM estado_turno e2
          WHERE e2.id_turno = turno.id
            AND e2.fecha_baja IS NULL
        )
    )`);
  }
  if (filtro.estados?.length) {
    const lista = sql.join(
      filtro.estados.map((estado) => sql`${estado}`),
      sql`, `,
    );
    condiciones.push(sql`EXISTS (
      SELECT 1
      FROM estado_turno e
      WHERE e.id_turno = turno.id
        AND e.estado IN (${lista})
        AND e.fecha_baja IS NULL
        AND e.numero = (
          SELECT max(e2.numero)
          FROM estado_turno e2
          WHERE e2.id_turno = turno.id
            AND e2.fecha_baja IS NULL
        )
    )`);
  }

  return and(...condiciones)!;
}

/**
 * Existe otro turno activo que se solape en horario con el que se quiere
 * crear. Los extremos no cuentan como solapamiento: un turno que termina a las
 * 10:00 y otro que arranca a las 10:00 conviven.
 */
async function existeSolape(
  executor: Executor,
  condiciones: SQL[],
): Promise<boolean> {
  const filas = await executor
    .select({ uno: sql`1` })
    .from(turno)
    .where(and(...condiciones))
    .limit(1);

  return filas.length > 0;
}

function condicionesSolape(
  input: Pick<
    CrearTurnoInput,
    'fecha' | 'horaInicio' | 'horaFin' | 'idHospital'
  >,
  excluirId?: string,
): SQL[] {
  const condiciones: SQL[] = [
    eq(turno.idHospital, input.idHospital),
    eq(turno.fecha, input.fecha),
    isNull(turno.fechaBaja),
    sql`${turno.horaInicio} < ${input.horaFin}`,
    sql`${turno.horaFin} > ${input.horaInicio}`,
  ];

  if (excluirId) {
    condiciones.push(sql`${turno.id} <> ${excluirId}`);
  }

  return condiciones;
}

/**
 * Devuelve el motivo del primer solapamiento encontrado: el medico se evalua
 * antes que el consultorio para que el mensaje de error sea el mas util.
 */
async function detectarConflicto(
  executor: Executor,
  input: CrearTurnoInput,
  excluirId?: string,
): Promise<ConflictoTurno | null> {
  const base = condicionesSolape(input, excluirId);

  if (
    await existeSolape(executor, [
      ...base,
      eq(turno.idPersona, input.idPersona),
    ])
  ) {
    return 'medico';
  }

  if (
    input.idConsultorio &&
    (await existeSolape(executor, [
      ...base,
      eq(turno.idConsultorio, input.idConsultorio),
    ]))
  ) {
    return 'consultorio';
  }

  return null;
}

function columnasEstado() {
  return {
    numero: estadoTurno.numero,
    estado: estadoTurno.estado,
    idUsuario: estadoTurno.idUsuario,
    idPaciente: estadoTurno.idPaciente,
    fecha: estadoTurno.fechaAlta,
  };
}

async function estadoVigente(
  executor: Executor,
  idTurno: string,
): Promise<EstadoTurnoActual | undefined> {
  const [actual] = await executor
    .select(columnasEstado())
    .from(estadoTurno)
    .where(and(eq(estadoTurno.idTurno, idTurno), isNull(estadoTurno.fechaBaja)))
    .orderBy(desc(estadoTurno.numero))
    .limit(1);

  return actual;
}

/**
 * Detecta el conflicto e inserta el turno con su estado inicial. Se usa tanto
 * para el alta individual como para cada slot de una tanda, siempre dentro de
 * una transaccion.
 */
async function insertarTurno(
  tx: Executor,
  input: CrearTurnoInput,
  estadoInicial: EstadoTurno = ESTADO_INICIAL_TURNO,
): Promise<CrearTurnoResultado> {
  const conflicto = await detectarConflicto(tx, input);
  if (conflicto) {
    return { id: null, conflicto };
  }

  const [creado] = await tx
    .insert(turno)
    .values({
      idHospital: input.idHospital,
      idPersona: input.idPersona,
      idEspecialidad: input.idEspecialidad,
      idConsultorio: input.idConsultorio,
      fecha: input.fecha,
      horaInicio: input.horaInicio,
      horaFin: input.horaFin,
    })
    .returning({ id: turno.id });

  await tx.insert(estadoTurno).values({
    idTurno: creado.id,
    idUsuario: null,
    idPaciente: null,
    estado: estadoInicial,
  });

  return { id: creado.id, conflicto: null };
}

export function createTurnoRepository(
  executor: Executor,
  transaction: TransactionRunner,
): TurnoRepository {
  return {
    async listar(filtro) {
      const condiciones = condicionesListado(filtro);

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            id: turno.id,
            idHospital: turno.idHospital,
            hospitalNombre: hospital.nombre,
            hospitalLogoUrl: logoUrlSql(hospital.logoToken),
            fecha: turno.fecha,
            horaInicio: turno.horaInicio,
            horaFin: turno.horaFin,
            idPersona: turno.idPersona,
            idEspecialidad: turno.idEspecialidad,
            idConsultorio: turno.idConsultorio,
            medicoNombre: persona.nombre,
            medicoApellido: persona.apellido,
            especialidadNombre: especialidad.nombre,
            consultorioNumero: consultorio.numero,
            minutosTolerancia: sql<number>`coalesce(${hospital.minutosTolerancia}, 0)`,
          })
          .from(turno)
          .innerJoin(persona, eq(persona.id, turno.idPersona))
          .innerJoin(especialidad, eq(especialidad.id, turno.idEspecialidad))
          .leftJoin(consultorio, eq(consultorio.id, turno.idConsultorio))
          .innerJoin(hospital, eq(hospital.id, turno.idHospital))
          .where(condiciones)
          .orderBy(
            ...(filtro.orden === 'fecha' && filtro.direccion === 'desc'
              ? [desc(turno.fecha), desc(turno.horaInicio), desc(turno.id)]
              : [asc(turno.fecha), asc(turno.horaInicio), asc(turno.id)]),
          )
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor.select({ total: count() }).from(turno).where(condiciones),
      ]);

      // El estado vigente se resuelve con una segunda consulta. Se descarta el
      // `LEFT JOIN LATERAL` que sugiere el plan porque igualaria el resultado
      // con dos consultas en vez de una: aca el `count` ya es una consulta
      // aparte, y un lateral obligaria a arrastrarlo tambien. Ordenar por
      // `numero` descendente hace que la primera fila de cada turno sea la
      // vigente.
      const ids = filas.map((fila) => fila.id);
      const estados = ids.length
        ? await executor
            .select({
              idTurno: estadoTurno.idTurno,
              ...columnasEstado(),
              pacienteNombre: persona.nombre,
              pacienteApellido: persona.apellido,
              pacienteNumeroDocumento: persona.numeroDocumento,
            })
            .from(estadoTurno)
            .leftJoin(paciente, eq(paciente.idPersona, estadoTurno.idPaciente))
            .leftJoin(persona, eq(persona.id, paciente.idPersona))
            .where(
              and(
                inArray(estadoTurno.idTurno, ids),
                isNull(estadoTurno.fechaBaja),
              ),
            )
            .orderBy(desc(estadoTurno.numero))
        : [];

      const vigentePorTurno = new Map<string, EstadoVigenteListado>();
      for (const estado of estados) {
        if (!vigentePorTurno.has(estado.idTurno)) {
          vigentePorTurno.set(estado.idTurno, {
            numero: estado.numero,
            estado: estado.estado,
            idUsuario: estado.idUsuario,
            idPaciente: estado.idPaciente,
            fecha: estado.fecha,
            pacienteNombre: estado.pacienteNombre,
            pacienteApellido: estado.pacienteApellido,
            pacienteNumeroDocumento: estado.pacienteNumeroDocumento,
          });
        }
      }

      return {
        filas: filas.map((fila) => {
          const vigente = vigentePorTurno.get(fila.id);
          return {
            ...fila,
            estado: vigente?.estado ?? null,
            idPaciente: vigente?.idPaciente ?? null,
            pacienteNombre: vigente?.pacienteNombre ?? null,
            pacienteApellido: vigente?.pacienteApellido ?? null,
            pacienteNumeroDocumento: vigente?.pacienteNumeroDocumento ?? null,
            minutosTolerancia: Number(fila.minutosTolerancia ?? 0),
          };
        }),
        total,
      };
    },

    async crear(input) {
      // Todo el bloque va en una transaccion: la deteccion de superposicion y el
      // insert tienen que verse, o dos requests simultaneos pasan los dos.
      return transaction((tx) => insertarTurno(tx, input));
    },

    async crearTanda(input) {
      const { slots, estadoInicial, ...base } = input;

      return transaction(async (tx) => {
        let creados = 0;
        const omitidos: OmitidoTanda[] = [];

        // Secuencial a proposito: cada slot se valida contra los anteriores ya
        // insertados en la misma transaccion, asi una tanda no se solapa
        // consigo misma.
        for (const slot of slots) {
          const resultado = await insertarTurno(
            tx,
            { ...base, ...slot },
            estadoInicial,
          );
          if (resultado.conflicto) {
            omitidos.push({ ...slot, motivo: resultado.conflicto });
          } else {
            creados += 1;
          }
        }

        return { creados, omitidos };
      });
    },

    async actualizarConsultorio(input) {
      return transaction(async (tx) => {
        const [actual] = await tx
          .select({
            id: turno.id,
            idHospital: turno.idHospital,
            idPersona: turno.idPersona,
            idEspecialidad: turno.idEspecialidad,
            idConsultorio: turno.idConsultorio,
            fecha: turno.fecha,
            horaInicio: turno.horaInicio,
            horaFin: turno.horaFin,
          })
          .from(turno)
          .where(and(eq(turno.id, input.idTurno), isNull(turno.fechaBaja)))
          .limit(1);

        if (!actual || actual.idHospital !== input.idHospital) {
          return { actualizado: false, motivo: 'no_encontrado' };
        }

        const vigente = await estadoVigente(tx, input.idTurno);
        if (!vigente || !ESTADOS_BAJA_TURNO.includes(vigente.estado)) {
          return { actualizado: false, motivo: 'estado_no_habilitado' };
        }

        if (input.idConsultorio) {
          const conflicto = await detectarConflicto(
            tx,
            { ...actual, idConsultorio: input.idConsultorio },
            input.idTurno,
          );
          if (conflicto) {
            return { actualizado: false, motivo: conflicto };
          }
        }

        await tx
          .update(turno)
          .set({
            idConsultorio: input.idConsultorio,
            fechaActualizacion: new Date(),
          })
          .where(eq(turno.id, input.idTurno));

        return { actualizado: true };
      });
    },

    async darDeBaja(input) {
      return transaction(async (tx) => {
        const dadosDeBaja: string[] = [];
        const omitidos: OmitidoBaja[] = [];

        for (const idTurno of input.ids) {
          const [actual] = await tx
            .select({ id: turno.id, idHospital: turno.idHospital })
            .from(turno)
            .where(and(eq(turno.id, idTurno), isNull(turno.fechaBaja)))
            .limit(1);

          if (!actual || actual.idHospital !== input.idHospital) {
            omitidos.push({ idTurno, motivo: 'no_encontrado' });
            continue;
          }

          const vigente = await estadoVigente(tx, idTurno);
          if (!vigente || !ESTADOS_BAJA_TURNO.includes(vigente.estado)) {
            omitidos.push({ idTurno, motivo: 'estado_no_habilitado' });
            continue;
          }

          // Un turno ya solicitado tiene paciente: la baja deja el rastro de la
          // cancelacion antes de soft-deletear el turno.
          if (vigente.estado === 'solicitado') {
            await tx.insert(estadoTurno).values({
              idTurno,
              idUsuario: input.idUsuario,
              idPaciente: vigente.idPaciente,
              estado: 'cancelado',
            });
          }

          await tx
            .update(turno)
            .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
            .where(eq(turno.id, idTurno));

          dadosDeBaja.push(idTurno);
        }

        return { dadosDeBaja, omitidos };
      });
    },

    async publicarTurnos(input) {
      return transaction(async (tx) => {
        const publicados: string[] = [];
        const omitidos: OmitidoPublicacion[] = [];

        for (const idTurno of input.ids) {
          const [actual] = await tx
            .select({ id: turno.id, idHospital: turno.idHospital })
            .from(turno)
            .where(and(eq(turno.id, idTurno), isNull(turno.fechaBaja)))
            .limit(1);

          if (!actual || actual.idHospital !== input.idHospital) {
            omitidos.push({ idTurno, motivo: 'no_encontrado' });
            continue;
          }

          const vigente = await estadoVigente(tx, idTurno);
          // Solo se publica lo que sigue inactivo. Un turno ya publicado,
          // tomado, atendido, cancelado o dado de baja se omite sin tocarlo.
          if (!vigente || vigente.estado !== 'inactivo') {
            omitidos.push({ idTurno, motivo: 'estado_no_habilitado' });
            continue;
          }

          await tx.insert(estadoTurno).values({
            idTurno,
            idUsuario: input.idUsuario,
            idPaciente: null,
            estado: 'disponible',
          });

          publicados.push(idTurno);
        }

        return { publicados, omitidos };
      });
    },

    async listarSolicitadosDelDia(input) {
      const condiciones = condicionesListado({
        idHospital: input.idHospital,
        fechaDesde: input.fecha,
        fechaHasta: input.fecha,
        estado: 'solicitado',
      });

      return executor
        .select({ id: turno.id, horaInicio: turno.horaInicio })
        .from(turno)
        .where(condiciones)
        .orderBy(asc(turno.horaInicio), asc(turno.id));
    },

    async marcarAusentes(input) {
      return transaction(async (tx) => {
        const actualizados: string[] = [];

        for (const idTurno of input.ids) {
          // Bloquea el turno y vuelve a leer el estado: dos recepcionistas
          // apretando el control a la vez no pueden insertar dos `ausente`.
          const [actual] = await tx
            .select({ id: turno.id, idHospital: turno.idHospital })
            .from(turno)
            .where(and(eq(turno.id, idTurno), isNull(turno.fechaBaja)))
            .for('update')
            .limit(1);

          if (!actual || actual.idHospital !== input.idHospital) {
            continue;
          }

          const vigente = await estadoVigente(tx, idTurno);
          if (!vigente || vigente.estado !== 'solicitado') {
            continue;
          }

          await tx.insert(estadoTurno).values({
            idTurno,
            idUsuario: input.idUsuario,
            idPaciente: vigente.idPaciente,
            estado: 'ausente',
          });
          actualizados.push(idTurno);
        }

        return actualizados;
      });
    },

    async asignarTurno(input) {
      return transaction(async (tx) => {
        // Bloquea el turno hasta terminar la transaccion: dos recepcionistas
        // mirando el mismo turno libre no pueden asignarlo los dos.
        const [actual] = await tx
          .select({ id: turno.id, idHospital: turno.idHospital })
          .from(turno)
          .where(and(eq(turno.id, input.idTurno), isNull(turno.fechaBaja)))
          .for('update')
          .limit(1);

        if (!actual || actual.idHospital !== input.idHospital) {
          return { asignado: false, motivo: 'no_encontrado' };
        }

        const [pacienteFila] = await tx
          .select({ id: paciente.idPersona })
          .from(paciente)
          .where(
            and(
              eq(paciente.idPersona, input.idPaciente),
              isNull(paciente.fechaBaja),
            ),
          )
          .limit(1);

        if (!pacienteFila) {
          return { asignado: false, motivo: 'paciente_invalido' };
        }

        const vigente = await estadoVigente(tx, input.idTurno);
        if (!vigente || vigente.estado !== 'disponible') {
          return { asignado: false, motivo: 'estado_no_habilitado' };
        }

        const [insertado] = await tx
          .insert(estadoTurno)
          .values({
            idTurno: input.idTurno,
            idUsuario: input.idUsuario,
            idPaciente: input.idPaciente,
            estado: 'solicitado',
          })
          .returning(columnasEstado());

        return { asignado: true, estado: insertado };
      });
    },

    async pacienteExiste(idPersona) {
      const [fila] = await executor
        .select({ uno: sql`1` })
        .from(paciente)
        .where(
          and(eq(paciente.idPersona, idPersona), isNull(paciente.fechaBaja)),
        )
        .limit(1);

      return Boolean(fila);
    },

    async obtenerMinutosTolerancia(idHospital) {
      const [fila] = await executor
        .select({
          minutos: sql<number>`coalesce(${hospital.minutosTolerancia}, 0)`,
        })
        .from(hospital)
        .where(eq(hospital.id, idHospital))
        .limit(1);

      return Number(fila?.minutos ?? 0);
    },

    async listarVisitas(input) {
      const condiciones: SQL[] = [];
      if (input.idPaciente) {
        condiciones.push(eq(visita.idPaciente, input.idPaciente));
      }
      if (input.idTurno) {
        condiciones.push(eq(visita.idTurno, input.idTurno));
      }

      return executor
        .select({
          id: visita.id,
          idPaciente: visita.idPaciente,
          idTurno: visita.idTurno,
          numeroEstadoTurno: visita.numeroEstadoTurno,
          observacion: visita.observacion,
          diagnostico: visita.diagnostico,
          fechaAlta: visita.fechaAlta,
          fecha: turno.fecha,
          horaInicio: turno.horaInicio,
          horaFin: turno.horaFin,
          medicoNombre: persona.nombre,
          medicoApellido: persona.apellido,
          especialidadNombre: especialidad.nombre,
        })
        .from(visita)
        .innerJoin(turno, eq(turno.id, visita.idTurno))
        .innerJoin(persona, eq(persona.id, turno.idPersona))
        .innerJoin(especialidad, eq(especialidad.id, turno.idEspecialidad))
        .where(condiciones.length > 0 ? and(...condiciones) : undefined)
        .orderBy(desc(visita.fechaAlta), desc(visita.id))
        .limit(input.limite);
    },

    async registrarEstado(input) {
      const [insertado] = await executor
        .insert(estadoTurno)
        .values({
          idTurno: input.idTurno,
          idUsuario: input.idUsuario,
          idPaciente: input.idPaciente,
          estado: input.estado,
        })
        .returning(columnasEstado());

      return insertado;
    },

    async obtenerEstadoActual(idTurno) {
      return estadoVigente(executor, idTurno);
    },

    async obtenerEstado({ idTurno, numero }) {
      const [estado] = await executor
        .select(columnasEstado())
        .from(estadoTurno)
        .where(
          and(
            eq(estadoTurno.idTurno, idTurno),
            eq(estadoTurno.numero, numero),
            isNull(estadoTurno.fechaBaja),
          ),
        )
        .limit(1);

      return estado;
    },

    async obtenerTurno(idTurno) {
      const [fila] = await executor
        .select({
          id: turno.id,
          idHospital: turno.idHospital,
          hospitalNombre: hospital.nombre,
          hospitalLogoUrl: logoUrlSql(hospital.logoToken),
          idPersona: turno.idPersona,
          idEspecialidad: turno.idEspecialidad,
          idConsultorio: turno.idConsultorio,
          fecha: turno.fecha,
          horaInicio: turno.horaInicio,
          horaFin: turno.horaFin,
          medicoNombre: persona.nombre,
          medicoApellido: persona.apellido,
          especialidadNombre: especialidad.nombre,
          consultorioNumero: consultorio.numero,
        })
        .from(turno)
        .innerJoin(persona, eq(persona.id, turno.idPersona))
        .innerJoin(especialidad, eq(especialidad.id, turno.idEspecialidad))
        .innerJoin(hospital, eq(hospital.id, turno.idHospital))
        .leftJoin(consultorio, eq(consultorio.id, turno.idConsultorio))
        .where(and(eq(turno.id, idTurno), isNull(turno.fechaBaja)))
        .limit(1);

      return fila;
    },

    async medicoHabilitado(idPersona, idEspecialidad) {
      const [fila] = await executor
        .select({ uno: sql`1` })
        .from(medicoEspecialidad)
        .where(
          and(
            eq(medicoEspecialidad.idPersona, idPersona),
            eq(medicoEspecialidad.idEspecialidad, idEspecialidad),
            isNull(medicoEspecialidad.fechaBaja),
          ),
        )
        .limit(1);

      return Boolean(fila);
    },

    async consultorioPerteneceA(idConsultorio, idHospital) {
      const [fila] = await executor
        .select({ uno: sql`1` })
        .from(consultorio)
        .where(
          and(
            eq(consultorio.id, idConsultorio),
            eq(consultorio.idHospital, idHospital),
            isNull(consultorio.fechaBaja),
          ),
        )
        .limit(1);

      return Boolean(fila);
    },

    async registrarVisita(input) {
      const [creada] = await executor
        .insert(visita)
        .values({
          idPaciente: input.idPaciente,
          idTurno: input.idTurno,
          numeroEstadoTurno: input.numeroEstadoTurno,
          observacion: input.observacion,
          diagnostico: input.diagnostico,
        })
        .returning({ id: visita.id });

      return { id: creada.id };
    },

    async existeVisita(idTurno) {
      const [fila] = await executor
        .select({ uno: sql`1` })
        .from(visita)
        .where(and(eq(visita.idTurno, idTurno), isNull(visita.fechaBaja)))
        .limit(1);

      return Boolean(fila);
    },

    async finalizarAtencion(input) {
      return transaction(async (tx) => {
        // Bloquea el turno hasta el commit. La revalidación del estado y el
        // alta de la visita ocurren dentro de la misma transacción, así que dos
        // finalizaciones concurrentes no pueden crear dos visitas.
        const [actual] = await tx
          .select({ id: turno.id })
          .from(turno)
          .where(and(eq(turno.id, input.idTurno), isNull(turno.fechaBaja)))
          .for('update')
          .limit(1);

        if (!actual) {
          return {
            finalizado: false as const,
            motivo: 'no_encontrado' as const,
          };
        }

        const vigente = await estadoVigente(tx, input.idTurno);
        if (!vigente || vigente.estado !== 'en_atencion') {
          return {
            finalizado: false as const,
            motivo: 'estado_no_habilitado' as const,
          };
        }
        if (!vigente.idPaciente) {
          return {
            finalizado: false as const,
            motivo: 'paciente_requerido' as const,
          };
        }

        const [insertado] = await tx
          .insert(estadoTurno)
          .values({
            idTurno: input.idTurno,
            idUsuario: input.idUsuario,
            idPaciente: vigente.idPaciente,
            estado: 'atendido',
          })
          .returning(columnasEstado());

        await tx.insert(visita).values({
          idPaciente: vigente.idPaciente,
          idTurno: input.idTurno,
          numeroEstadoTurno: insertado.numero,
          observacion: input.observacion,
          diagnostico: input.diagnostico,
        });

        return { finalizado: true as const, estado: insertado };
      });
    },

    async listarCatalogoTanda(idHospital) {
      const filasMedicos = await executor
        .selectDistinct({
          idPersona: persona.id,
          nombre: persona.nombre,
          apellido: persona.apellido,
        })
        .from(medico)
        .innerJoin(usuario, eq(usuario.idPersona, medico.idPersona))
        .innerJoin(persona, eq(persona.id, medico.idPersona))
        .innerJoin(usuarioRol, eq(usuarioRol.idUsuario, usuario.id))
        .innerJoin(rol, eq(rol.id, usuarioRol.idRol))
        .where(
          and(
            eq(usuarioRol.idHospital, idHospital),
            eq(rol.nombre, 'MEDICO'),
            isNull(usuario.fechaBaja),
            isNull(medico.fechaBaja),
            isNull(usuarioRol.fechaBaja),
          ),
        )
        .orderBy(asc(persona.apellido), asc(persona.nombre));

      const idsMedicos = filasMedicos.map((fila) => fila.idPersona);
      const asignaciones =
        idsMedicos.length > 0
          ? await executor
              .select({
                idPersona: medicoEspecialidad.idPersona,
                idEspecialidad: medicoEspecialidad.idEspecialidad,
              })
              .from(medicoEspecialidad)
              .where(
                and(
                  inArray(medicoEspecialidad.idPersona, idsMedicos),
                  isNull(medicoEspecialidad.fechaBaja),
                ),
              )
          : [];

      const especialidadesPorMedico = new Map<string, string[]>();
      for (const asignacion of asignaciones) {
        const lista = especialidadesPorMedico.get(asignacion.idPersona) ?? [];
        lista.push(asignacion.idEspecialidad);
        especialidadesPorMedico.set(asignacion.idPersona, lista);
      }

      const especialidades = await executor
        .select({ id: especialidad.id, nombre: especialidad.nombre })
        .from(especialidad)
        .where(isNull(especialidad.fechaBaja))
        .orderBy(asc(especialidad.nombre));

      return {
        medicos: filasMedicos.map((fila) => ({
          ...fila,
          especialidadIds: especialidadesPorMedico.get(fila.idPersona) ?? [],
        })),
        especialidades,
      };
    },

    listarConsultorios(idHospital) {
      return executor
        .select({
          id: consultorio.id,
          numero: consultorio.numero,
          idHospital: consultorio.idHospital,
        })
        .from(consultorio)
        .where(
          and(
            eq(consultorio.idHospital, idHospital),
            isNull(consultorio.fechaBaja),
          ),
        )
        .orderBy(asc(consultorio.numero));
    },

    async crearConsultorio(input) {
      const [creado] = await executor
        .insert(consultorio)
        .values({ idHospital: input.idHospital, numero: input.numero })
        .returning({ id: consultorio.id });

      return { id: creado.id };
    },
  };
}
