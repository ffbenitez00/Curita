import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  consultorio,
  estadoTurno,
  turno,
  visita,
} from '../../db/schema/index.js';
import { estadoTurnoEnum } from '../../db/schema/turno.js';

export type EstadoTurno = (typeof estadoTurnoEnum.enumValues)[number];

/**
 * Estado con el que nace un turno. Vive en el repositorio porque es el valor
 * que se inserta en `estado_turno` al crearlo.
 */
export const ESTADO_INICIAL_TURNO: EstadoTurno = 'disponible';

export type EstadoTurnoActual = {
  numero: number;
  estado: EstadoTurno;
  idUsuario: string | null;
  idPaciente: string | null;
  idConsultorio: string | null;
  fecha: Date;
};

export type TurnoListado = {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  idPersona: string;
  idEspecialidad: string;
  /**
   * Estado vigente. Es null si el turno no tiene estados activos: no deberia
   * ocurrir porque `crear` inserta el inicial en la misma transaccion.
   */
  estado: EstadoTurno | null;
  idPaciente: string | null;
  idConsultorio: string | null;
};

export type ListarTurnoInput = {
  idHospital: string;
  fecha: string;
  idPersona?: string;
  idEspecialidad?: string;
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
  fecha: string;
  horaInicio: string;
  horaFin: string;
};

/**
 * `id: null` cuando el medico ya tiene un turno que se superpone. La
 * superposicion se detecta **dentro** de la transaccion de `crear`: consultarla
 * antes desde el servicio deja pasar dos requests concurrentes.
 */
export type CrearTurnoResultado =
  { id: string; superpuesto: false } | { id: null; superpuesto: true };

export type RegistrarVisitaInput = {
  idPaciente: string;
  idTurno: string;
  numeroEstadoTurno: number;
  observacion: string | null;
  diagnostico: string | null;
};

export type ConsultorioListado = {
  id: string;
  numero: number;
  idHospital: string;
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
  registrarEstado(input: {
    idTurno: string;
    idUsuario: string | null;
    idPaciente: string | null;
    idConsultorio: string | null;
    estado: EstadoTurno;
  }): Promise<EstadoTurnoActual>;
  obtenerEstadoActual(idTurno: string): Promise<EstadoTurnoActual | undefined>;
  obtenerEstado(input: {
    idTurno: string;
    numero: number;
  }): Promise<EstadoTurnoActual | undefined>;
  obtenerTurno(
    idTurno: string,
  ): Promise<{ id: string; idHospital: string } | undefined>;
  registrarVisita(input: RegistrarVisitaInput): Promise<{ id: string }>;
  listarConsultorios(idHospital: string): Promise<ConsultorioListado[]>;
  crearConsultorio(input: {
    idHospital: string;
    numero: number;
  }): Promise<{ id: string }>;
}

function condicionesListado(filtro: ListarTurnoInput): SQL {
  const condiciones: SQL[] = [
    eq(turno.idHospital, filtro.idHospital),
    eq(turno.fecha, filtro.fecha),
    isNull(turno.fechaBaja),
  ];

  if (filtro.idPersona) {
    condiciones.push(eq(turno.idPersona, filtro.idPersona));
  }
  if (filtro.idEspecialidad) {
    condiciones.push(eq(turno.idEspecialidad, filtro.idEspecialidad));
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

  return and(...condiciones)!;
}

/**
 * Existe otro turno activo del mismo medico, en la misma fecha, que se solape
 * en horario. Los extremos no cuentan como solapamiento: un turno que termina a
 * las 10:00 y otro que arranca a las 10:00 conviven. El filtro por
 * (id_persona, fecha) lo cubre `turno_medico_fecha_idx`.
 */
function haySuperposicion(
  executor: Executor,
  input: CrearTurnoInput,
  excluirId?: string,
): Promise<boolean> {
  const condiciones: SQL[] = [
    eq(turno.idPersona, input.idPersona),
    eq(turno.fecha, input.fecha),
    isNull(turno.fechaBaja),
    sql`${turno.horaInicio} < ${input.horaFin}`,
    sql`${turno.horaFin} > ${input.horaInicio}`,
  ];

  if (excluirId) {
    condiciones.push(sql`${turno.id} <> ${excluirId}`);
  }

  return executor
    .select({ uno: sql`1` })
    .from(turno)
    .where(and(...condiciones))
    .limit(1)
    .then((filas) => filas.length > 0);
}

function columnasEstado() {
  return {
    numero: estadoTurno.numero,
    estado: estadoTurno.estado,
    idUsuario: estadoTurno.idUsuario,
    idPaciente: estadoTurno.idPaciente,
    idConsultorio: estadoTurno.idConsultorio,
    fecha: estadoTurno.fechaAlta,
  };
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
            fecha: turno.fecha,
            horaInicio: turno.horaInicio,
            horaFin: turno.horaFin,
            idPersona: turno.idPersona,
            idEspecialidad: turno.idEspecialidad,
          })
          .from(turno)
          .where(condiciones)
          .orderBy(asc(turno.horaInicio), asc(turno.id))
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
            .select({ idTurno: estadoTurno.idTurno, ...columnasEstado() })
            .from(estadoTurno)
            .where(
              and(
                inArray(estadoTurno.idTurno, ids),
                isNull(estadoTurno.fechaBaja),
              ),
            )
            .orderBy(desc(estadoTurno.numero))
        : [];

      const vigentePorTurno = new Map<string, EstadoTurnoActual>();
      for (const estado of estados) {
        if (!vigentePorTurno.has(estado.idTurno)) {
          vigentePorTurno.set(estado.idTurno, {
            numero: estado.numero,
            estado: estado.estado,
            idUsuario: estado.idUsuario,
            idPaciente: estado.idPaciente,
            idConsultorio: estado.idConsultorio,
            fecha: estado.fecha,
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
            idConsultorio: vigente?.idConsultorio ?? null,
          };
        }),
        total,
      };
    },

    async crear(input) {
      // Todo el bloque va en una transaccion: la deteccion de superposicion y el
      // insert tienen que verse, o dos requests simultaneos pasan los dos.
      return transaction(async (tx) => {
        if (await haySuperposicion(tx, input)) {
          return { id: null, superpuesto: true };
        }

        const [creado] = await tx
          .insert(turno)
          .values({
            idHospital: input.idHospital,
            idPersona: input.idPersona,
            idEspecialidad: input.idEspecialidad,
            fecha: input.fecha,
            horaInicio: input.horaInicio,
            horaFin: input.horaFin,
          })
          .returning({ id: turno.id });

        await tx.insert(estadoTurno).values({
          idTurno: creado.id,
          idUsuario: null,
          idPaciente: null,
          idConsultorio: null,
          estado: ESTADO_INICIAL_TURNO,
        });

        return { id: creado.id, superpuesto: false };
      });
    },

    async registrarEstado(input) {
      const [insertado] = await executor
        .insert(estadoTurno)
        .values({
          idTurno: input.idTurno,
          idUsuario: input.idUsuario,
          idPaciente: input.idPaciente,
          idConsultorio: input.idConsultorio,
          estado: input.estado,
        })
        .returning(columnasEstado());

      return insertado;
    },

    async obtenerEstadoActual(idTurno) {
      const [actual] = await executor
        .select(columnasEstado())
        .from(estadoTurno)
        .where(
          and(eq(estadoTurno.idTurno, idTurno), isNull(estadoTurno.fechaBaja)),
        )
        .orderBy(desc(estadoTurno.numero))
        .limit(1);

      return actual;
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
        .select({ id: turno.id, idHospital: turno.idHospital })
        .from(turno)
        .where(and(eq(turno.id, idTurno), isNull(turno.fechaBaja)))
        .limit(1);

      return fila;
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
