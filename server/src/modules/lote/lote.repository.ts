import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  sql,
} from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import type { Executor } from '../../db.js';
import {
  condicion,
  contraindicadoEn,
  estadoLote,
  estadoReceta,
  farmaco,
  hospital,
  lote,
  medico,
  paciente,
  persona,
  receta,
  retiro,
  usuario,
} from '../../db/schema/index.js';
import { estadoLoteEnum } from '../../db/schema/lote.js';
import { estadoRecetaEnum } from '../../db/schema/receta.js';
import { hoyGmt3 } from '../../lib/fecha-hora.js';
import { ordenar, ordenarTexto, type DireccionOrden } from '../../lib/orden.js';
import { logoUrlSql } from '../hospital/hospital.logo.js';

// `persona` se une varias veces (paciente, medico y autor del estado): alias
// obligatorios.
const personaPaciente = alias(persona, 'persona_paciente');
const personaMedico = alias(persona, 'persona_medico');
const personaEstado = alias(persona, 'persona_estado');

export type EstadoLote = (typeof estadoLoteEnum.enumValues)[number];
export type EstadoReceta = (typeof estadoRecetaEnum.enumValues)[number];

/**
 * Estado con que nace un lote y una receta. Viven en el repositorio porque son
 * los valores que se insertan al crearlos.
 */
export const ESTADO_INICIAL_LOTE: EstadoLote = 'disponible';
export const ESTADO_INICIAL_RECETA: EstadoReceta = 'disponible';

export type EstadoLoteActual = {
  numero: number;
  estado: EstadoLote;
  idUsuario: string | null;
  fecha: Date;
};

export type EstadoRecetaActual = {
  numero: number;
  estado: EstadoReceta;
  idUsuario: string | null;
  fecha: Date;
};

/**
 * Fila del historial de una receta. `usuarioNombre`/`usuarioApellido` quedan en
 * null cuando la transicion fue automatica (`idUsuario` null).
 */
export type CambioEstadoReceta = {
  numero: number;
  estado: EstadoReceta;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  fecha: Date;
};

export type LoteListado = {
  id: string;
  codigoLote: string;
  idHospital: string;
  idFarmaco: string;
  /** Nombre comercial del fármaco, resuelto por join en el listado. */
  farmacoNombre: string;
  fechaFabricacion: Date | null;
  fechaVencimiento: Date | null;
  cantidad: number;
  cantidadDisponible: number;
  /** Estado vigente. Null si el lote no tiene estados activos. */
  estado: EstadoLote | null;
};

/**
 * Fila del stock dispensable de un fármaco: solo los datos que necesita el
 * selector de lote al dispensar (id, vencimiento y saldo).
 */
export type StockLote = {
  id: string;
  codigoLote: string;
  fechaVencimiento: Date | null;
  cantidadDisponible: number;
};

export type RecetaListado = {
  id: string;
  idHospital: string;
  idPaciente: string;
  idPersona: string;
  idFarmaco: string;
  /** Nombre/apellido del paciente y nombre comercial del farmaco: nombres de
   * presentacion para la tabla, resueltos con joins en el listado. */
  pacienteNombre: string;
  pacienteApellido: string;
  farmacoNombre: string;
  /** Nombre del hospital que emitio la receta (util en el portal paciente). */
  hospitalNombre: string;
  unidades: number | null;
  /**
   * Unidades que todavia se pueden retirar: `unidades` menos la suma de los
   * retiros vigentes. Es `null` cuando la receta no fija `unidades` (sin tope).
   */
  unidadesPendientes: number | null;
  /** Suma de retiros vigentes; se usa para habilitar la edición. */
  unidadesRetiradas: number;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  /** `timestamptz` de emision: el listado muestra la fecha de la receta. */
  fechaAlta: Date;
  estado: EstadoReceta | null;
  /** Ultimo cambio de estado con su autor, para el listado. */
  ultimoCambioEstado: CambioEstadoReceta | null;
};

export type AlertaCondicion = {
  id: string;
  nombre: string;
};

export type AlertaReceta = {
  id: string;
  idFarmaco: string;
  farmacoNombre: string;
  fechaVencimiento: string | null;
  dosis: string | null;
  unidadesPendientes: number | null;
};

/** Alertas de seguridad al prescribir un fármaco para un paciente. */
export type AlertasReceta = {
  /** Condiciones vigentes del paciente contraindicadas con el fármaco. */
  condiciones: AlertaCondicion[];
  /** Recetas vigentes del paciente con interacción farmaco × farmaco. */
  recetas: AlertaReceta[];
};

/**
 * Detalle completo de una receta para la vista imprimible: paciente, medico
 * prescriptor, farmaco e institucion. `estado` es el estado vigente (o null si
 * la receta no tiene estados activos).
 */
export type RecetaDetalle = {
  id: string;
  idHospital: string;
  /** `id_persona` del paciente: sirve para el alcance de fila (`ver` propio). */
  idPaciente: string;
  /** `id_persona` del médico prescriptor: también puede ver el detalle. */
  idPersona: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  fechaAlta: Date;
  estado: EstadoReceta | null;
  /** Historial completo de estados, en orden cronologico. */
  historial: CambioEstadoReceta[];
  paciente: {
    nombre: string;
    apellido: string;
    numeroDocumento: number;
    obraSocial: string | null;
  };
  medico: {
    nombre: string;
    apellido: string;
    numeroMatricula: string;
  };
  farmaco: {
    nombreComercial: string;
    descripcion: string | null;
    presentacion: string | null;
    cantidad: number | null;
    unidad: string | null;
    laboratorio: string | null;
  };
  hospital: {
    id: string;
    nombre: string;
    /** URL opaca del logo; `null` si el hospital no tiene. */
    logoUrl: string | null;
    cuit: string;
    telefono: string | null;
    direccion: string | null;
    ciudad: string | null;
    provincia: string | null;
  };
};

export type ListarLoteInput = {
  idHospital: string;
  idFarmaco?: string;
  /** Búsqueda por nombre/presentación/laboratorio o prefijo de id de lote. */
  q?: string;
  orden?: string;
  direccion?: DireccionOrden;
  limit: number;
  offset: number;
};

export type ListarRecetaInput = {
  /** Ausente en el portal del paciente: sus recetas cruzan hospitales. */
  idHospital?: string;
  idFarmaco?: string;
  idPaciente?: string;
  /** Médico prescriptor: acota la vista propia del médico. */
  idPersona?: string;
  /** Búsqueda por paciente (nombre/apellido/DNI) o fármaco. */
  q?: string;
  /** Estado vigente de la receta (`disponible`, `consumida`, `vencida`). */
  estado?: EstadoReceta;
  /** Excluye recetas con fecha de vencimiento anterior a hoy (GMT-3). */
  soloVigentes?: boolean;
  orden?: string;
  direccion?: DireccionOrden;
  limit: number;
  offset: number;
  /** Cuando es true, limit/offset paginan por pacientes (usuarios). */
  paginarPorPaciente?: boolean;
};

export type AlertasRecetaInput = {
  idPaciente: string;
  idFarmaco: string;
  /** Fecha local GMT-3 (AAAA-MM-DD) para evaluar vencimientos. */
  fechaHoy: string;
};

export type CrearLoteInput = {
  idHospital: string;
  codigoLote: string;
  idFarmaco: string;
  fechaFabricacion: Date | null;
  fechaVencimiento: Date;
  cantidad: number;
};

export type ActualizarLoteInput = {
  idLote: string;
  codigoLote: string;
  fechaFabricacion: Date | null;
  fechaVencimiento: Date;
  cantidad: number;
};

export type CrearRecetaInput = {
  idHospital: string;
  idPaciente: string;
  idPersona: string;
  idFarmaco: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
};

export type CrearRecetasLoteInput = {
  idHospital: string;
  idPaciente: string;
  idPersona: string;
  recetas: Array<
    Omit<CrearRecetaInput, 'idHospital' | 'idPaciente' | 'idPersona'>
  >;
};

export type ActualizarRecetaInput = {
  idReceta: string;
  idFarmaco: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
};

/**
 * `cantidadDisponible: null` cuando el `UPDATE` con guard no toca ninguna fila:
 * el stock real habria que releerlo y para el 409 al cliente no hace falta.
 */
export type DescontarResultado =
  | { descontado: true; cantidadDisponible: number }
  | { descontado: false; cantidadDisponible: null };

export type DispensarRecetaInput = {
  idLote: string;
  idReceta: string;
  idUsuario: string;
  cantidad: number;
  fechaRetiro: string;
  observacion: string | null;
};

/**
 * La dispensación valida y descuenta dentro de la misma transaccion, asi que puede
 * fallar por stock o por pedir mas unidades de las pendientes. El service traduce
 * cada `motivo` a un 409.
 */
export type DispensarRecetaResultado =
  | { dispensado: false; motivo: 'stock' | 'excede' }
  | {
      dispensado: true;
      id: string;
      cantidadDisponible: number;
      /** Unidades que quedan por retirar; `null` si la receta no fija tope. */
      unidadesPendientes: number | null;
      /** `true` si la dispensación agotó las unidades y la receta quedó consumida. */
      consumida: boolean;
    };

/**
 * Lo inyecta `lote.dependencies.ts` para que el repositorio no abra conexiones
 * por su cuenta. Mismo contrato que el de `profesional`, `estudio`, `turno` y
 * `farmaco`.
 */
export type TransactionRunner = <T>(
  fn: (tx: Executor) => Promise<T>,
) => Promise<T>;

export interface LoteRepository {
  listar(
    input: ListarLoteInput,
  ): Promise<{ filas: LoteListado[]; total: number }>;
  listarStock(input: {
    idHospital: string;
    idFarmaco: string;
  }): Promise<{ lotes: StockLote[]; totalDisponible: number }>;
  listarRecetas(input: ListarRecetaInput): Promise<{
    filas: RecetaListado[];
    total: number;
    totalPacientes?: number;
  }>;
  obtenerAlertasReceta(input: AlertasRecetaInput): Promise<AlertasReceta>;
  buscarPorId(idLote: string): Promise<LoteListado | undefined>;
  crear(input: CrearLoteInput): Promise<{ id: string }>;
  actualizar(input: ActualizarLoteInput): Promise<{ id: string } | undefined>;
  registrarEstadoLote(input: {
    idLote: string;
    idUsuario: string;
    estado: EstadoLote;
  }): Promise<EstadoLoteActual>;
  obtenerEstadoLoteActual(
    idLote: string,
  ): Promise<EstadoLoteActual | undefined>;
  descontar(input: {
    idLote: string;
    cantidad: number;
  }): Promise<DescontarResultado>;
  crearReceta(input: CrearRecetaInput): Promise<{ id: string }>;
  crearRecetas(input: CrearRecetasLoteInput): Promise<{ ids: string[] }>;
  actualizarReceta(
    input: ActualizarRecetaInput,
  ): Promise<{ id: string } | undefined>;
  darDeBajaReceta(idReceta: string): Promise<{ id: string } | undefined>;
  obtenerReceta(idReceta: string): Promise<RecetaListado | undefined>;
  obtenerRecetaDetalle(idReceta: string): Promise<RecetaDetalle | undefined>;
  registrarEstadoReceta(input: {
    idReceta: string;
    idUsuario: string;
    estado: EstadoReceta;
  }): Promise<EstadoRecetaActual>;
  dispensarReceta(
    input: DispensarRecetaInput,
  ): Promise<DispensarRecetaResultado>;
}

function condicionesLote(filtro: ListarLoteInput): SQL {
  const condiciones: SQL[] = [
    eq(lote.idHospital, filtro.idHospital),
    isNull(lote.fechaBaja),
  ];

  if (filtro.idFarmaco) {
    condiciones.push(eq(lote.idFarmaco, filtro.idFarmaco));
  }
  if (filtro.q) {
    const patron = `%${filtro.q}%`;
    const codigo = filtro.q.toLowerCase();
    condiciones.push(
      sql`(
        ${farmaco.nombreComercial} ilike ${patron}
        or ${farmaco.gtin} ilike ${patron}
        or ${farmaco.presentacion} ilike ${patron}
        or ${farmaco.laboratorio} ilike ${patron}
        or lower(${lote.codigoLote}) like ${`${codigo}%`}
        or lower(${lote.id}::text) like ${`${codigo}%`}
      )`,
    );
  }

  return and(...condiciones)!;
}

function condicionesReceta(filtro: ListarRecetaInput): SQL {
  const condiciones: SQL[] = [isNull(receta.fechaBaja)];

  if (filtro.idHospital) {
    condiciones.push(eq(receta.idHospital, filtro.idHospital));
  }
  if (filtro.idFarmaco) {
    condiciones.push(eq(receta.idFarmaco, filtro.idFarmaco));
  }
  if (filtro.idPaciente) {
    condiciones.push(eq(receta.idPaciente, filtro.idPaciente));
  }
  if (filtro.idPersona) {
    condiciones.push(eq(receta.idPersona, filtro.idPersona));
  }
  if (filtro.q) {
    const patron = `%${filtro.q}%`;
    const dni = Number(filtro.q.replace(/\D/g, ''));
    const condicionesQ: SQL[] = [
      sql`${personaPaciente.nombre} ilike ${patron}`,
      sql`${personaPaciente.apellido} ilike ${patron}`,
      sql`${farmaco.nombreComercial} ilike ${patron}`,
    ];
    if (Number.isInteger(dni) && dni > 0) {
      condicionesQ.push(
        sql`cast(${personaPaciente.numeroDocumento} as text) ilike ${patron}`,
      );
    }
    condiciones.push(sql`(${sql.join(condicionesQ, sql` or `)})`);
  }
  if (filtro.soloVigentes) {
    condiciones.push(
      sql`(${receta.fechaVencimiento} is null or ${receta.fechaVencimiento} >= ${hoyGmt3()})`,
    );
  }
  // El estado no es una columna de `receta`: vive en `estado_receta` y solo vale
  // el vigente (el de mayor `numero` sin fecha de baja). Se filtra con un
  // subquery escalar para que el `count` de la paginacion cuente lo mismo.
  if (filtro.estado) {
    condiciones.push(
      sql`(
        select ${estadoReceta.estado}
        from ${estadoReceta}
        where ${estadoReceta.idReceta} = ${receta.id}
          and ${estadoReceta.fechaBaja} is null
        order by ${estadoReceta.numero} desc
        limit 1
      ) = ${filtro.estado}`,
    );
  }

  return and(...condiciones)!;
}

/**
 * `UPDATE ... WHERE cantidad_disponible >= :cantidad`. El guard va en la misma
 * sentencia a proposito: leer el stock antes y descontar despues deja pasar dos
 * retiros concurrentes que ambos venian suficiente. Si `returning()` no trae
 * filas, otro retiro se llevo la diferencia primero.
 *
 * El `check` lote_cantidad_coherente_check queda como ultima linea de defensa,
 * no como la primera.
 */
async function descontarEn(
  executor: Executor,
  input: { idLote: string; cantidad: number },
): Promise<DescontarResultado> {
  const [actualizado] = await executor
    .update(lote)
    .set({
      cantidadDisponible: sql`${lote.cantidadDisponible} - ${input.cantidad}`,
    })
    .where(
      and(
        eq(lote.id, input.idLote),
        isNull(lote.fechaBaja),
        sql`${lote.cantidadDisponible} >= ${input.cantidad}`,
      ),
    )
    .returning({ cantidadDisponible: lote.cantidadDisponible });

  return actualizado
    ? { descontado: true, cantidadDisponible: actualizado.cantidadDisponible }
    : { descontado: false, cantidadDisponible: null };
}

function columnasEstadoLote() {
  return {
    numero: estadoLote.numero,
    estado: estadoLote.estado,
    idUsuario: estadoLote.idUsuario,
    fecha: estadoLote.fechaAlta,
  };
}

function columnasEstadoReceta() {
  return {
    numero: estadoReceta.numero,
    estado: estadoReceta.estado,
    idUsuario: estadoReceta.idUsuario,
    fecha: estadoReceta.fechaAlta,
  };
}

/** Estados activos de una receta, con el nombre del autor si lo tuvieron. */
function historialReceta(
  executor: Executor,
  idReceta: string,
): Promise<CambioEstadoReceta[]> {
  return executor
    .select({
      numero: estadoReceta.numero,
      estado: estadoReceta.estado,
      idUsuario: estadoReceta.idUsuario,
      usuarioNombre: personaEstado.nombre,
      usuarioApellido: personaEstado.apellido,
      fecha: estadoReceta.fechaAlta,
    })
    .from(estadoReceta)
    .leftJoin(usuario, eq(usuario.id, estadoReceta.idUsuario))
    .leftJoin(personaEstado, eq(personaEstado.id, usuario.idPersona))
    .where(
      and(eq(estadoReceta.idReceta, idReceta), isNull(estadoReceta.fechaBaja)),
    )
    .orderBy(asc(estadoReceta.numero));
}

function columnasLote() {
  return {
    id: lote.id,
    codigoLote: lote.codigoLote,
    idHospital: lote.idHospital,
    idFarmaco: lote.idFarmaco,
    farmacoNombre: farmaco.nombreComercial,
    fechaFabricacion: lote.fechaFabricacion,
    fechaVencimiento: lote.fechaVencimiento,
    cantidad: lote.cantidad,
    cantidadDisponible: lote.cantidadDisponible,
  };
}

function columnasReceta() {
  return {
    id: receta.id,
    idHospital: receta.idHospital,
    idPaciente: receta.idPaciente,
    idPersona: receta.idPersona,
    idFarmaco: receta.idFarmaco,
    unidades: receta.unidades,
    dosis: receta.dosis,
    descripcion: receta.descripcion,
    fechaVencimiento: receta.fechaVencimiento,
    fechaAlta: receta.fechaAlta,
  };
}

/**
 * Unidades retiradas por receta (solo retiros vigentes), agrupadas en un
 * subquery que se une con LEFT JOIN. La receta sin retiros no aparece: el
 * `coalesce` de `unidadesPendientesExpr` la cuenta como cero.
 */
function retirosPorReceta(executor: Executor) {
  return executor
    .select({
      idReceta: retiro.idReceta,
      cantidadRetirada:
        sql<number>`coalesce(sum(${retiro.cantidad}), 0)::int`.as(
          'cantidad_retirada',
        ),
    })
    .from(retiro)
    .where(isNull(retiro.fechaBaja))
    .groupBy(retiro.idReceta)
    .as('retiros_receta');
}

/**
 * `unidades - retiradas`; `null` cuando la receta no fija `unidades` (los
 * retiros no tienen tope). El cast a `int` evita que Postgres devuelva el
 * `bigint` de `sum` como string.
 */
function unidadesPendientesExpr(retiros: ReturnType<typeof retirosPorReceta>) {
  return sql<number | null>`case
    when ${receta.unidades} is null then null
    else (${receta.unidades} - coalesce(${retiros.cantidadRetirada}, 0))::int
  end`;
}

/** Estado vigente del lote (mayor `numero` activo) como valor ordenable. */
const ESTADO_LOTE_ORDEN = sql`(
  SELECT e.estado
  FROM estado_lote e
  WHERE e.id_lote = ${lote.id}
    AND e.fecha_baja IS NULL
  ORDER BY e.numero DESC
  LIMIT 1
)`;

/** Estado vigente de la receta (mayor `numero` activo) como valor ordenable. */
const ESTADO_RECETA_ORDEN = sql`(
  SELECT e.estado
  FROM estado_receta e
  WHERE e.id_receta = ${receta.id}
    AND e.fecha_baja IS NULL
  ORDER BY e.numero DESC
  LIMIT 1
)`;

function ordenListadoLote(
  orden: string,
  direccion: DireccionOrden | undefined,
): SQL[] {
  const desempate = ordenar(lote.id, 'asc');

  switch (orden) {
    case 'cantidad':
      return [ordenar(lote.cantidad, direccion), desempate];
    case 'disponible':
      return [ordenar(lote.cantidadDisponible, direccion), desempate];
    case 'vencimiento':
      return [ordenar(lote.fechaVencimiento, direccion), desempate];
    case 'estado':
      return [ordenarTexto(ESTADO_LOTE_ORDEN, direccion), desempate];
    case 'farmaco':
    default:
      return [ordenarTexto(farmaco.nombreComercial, direccion), desempate];
  }
}

function ordenListadoReceta(
  orden: string,
  direccion: DireccionOrden | undefined,
  retiros: ReturnType<typeof retirosPorReceta>,
): SQL[] {
  const desempate = ordenar(receta.id, 'asc');

  switch (orden) {
    case 'farmaco':
      return [ordenarTexto(farmaco.nombreComercial, direccion), desempate];
    case 'pendientes':
      return [ordenar(unidadesPendientesExpr(retiros), direccion), desempate];
    case 'fecha':
      return [ordenar(receta.fechaAlta, direccion), desempate];
    case 'estado':
      return [ordenarTexto(ESTADO_RECETA_ORDEN, direccion), desempate];
    case 'apellido':
      return [
        ordenarTexto(personaPaciente.apellido, direccion),
        ordenarTexto(personaPaciente.nombre, direccion),
        desempate,
      ];
    case 'nombre':
      return [
        ordenarTexto(personaPaciente.nombre, direccion),
        ordenarTexto(personaPaciente.apellido, direccion),
        desempate,
      ];
    default:
      return [
        ordenarTexto(personaPaciente.apellido, direccion),
        ordenarTexto(personaPaciente.nombre, direccion),
        desempate,
      ];
  }
}

export function createLoteRepository(
  executor: Executor,
  transaction: TransactionRunner,
): LoteRepository {
  return {
    async listar(filtro) {
      const condiciones = condicionesLote(filtro);

      const ordenamientos = filtro.orden
        ? ordenListadoLote(filtro.orden, filtro.direccion)
        : [asc(lote.fechaVencimiento), asc(lote.id)];

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select(columnasLote())
          .from(lote)
          .innerJoin(farmaco, eq(lote.idFarmaco, farmaco.id))
          .where(condiciones)
          .orderBy(...ordenamientos)
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor
          .select({ total: count() })
          .from(lote)
          .innerJoin(farmaco, eq(lote.idFarmaco, farmaco.id))
          .where(condiciones),
      ]);

      return {
        filas: await conEstadoLote(executor, filas),
        total,
      };
    },

    async listarStock(input) {
      // `cantidadDisponible > 0` acota en SQL; el estado vigente se resuelve
      // despues (misma segunda consulta que el listado) porque un lote con
      // saldo puede estar vencido o descartado y no debe dispensarse.
      const filas = await executor
        .select({
          id: lote.id,
          codigoLote: lote.codigoLote,
          fechaVencimiento: lote.fechaVencimiento,
          cantidadDisponible: lote.cantidadDisponible,
        })
        .from(lote)
        .where(
          and(
            eq(lote.idHospital, input.idHospital),
            eq(lote.idFarmaco, input.idFarmaco),
            isNull(lote.fechaBaja),
            gt(lote.cantidadDisponible, 0),
            // Un lote vencido no es stock dispensable aunque conserve saldo.
            sql`(${lote.fechaVencimiento} is null or ${lote.fechaVencimiento} >= ${hoyGmt3()})`,
          ),
        )
        // Vencimiento mas cercano primero (los sin fecha van al final).
        .orderBy(asc(lote.fechaVencimiento), asc(lote.id));

      const disponibles = (await conEstadoLote(executor, filas)).filter(
        (fila) => fila.estado === 'disponible',
      );

      return {
        lotes: disponibles.map(
          ({ id, codigoLote, fechaVencimiento, cantidadDisponible }) => ({
            id,
            codigoLote,
            fechaVencimiento,
            cantidadDisponible,
          }),
        ),
        totalDisponible: disponibles.reduce(
          (total, fila) => total + fila.cantidadDisponible,
          0,
        ),
      };
    },

    async listarRecetas(filtro) {
      const condiciones = condicionesReceta(filtro);
      const retiros = retirosPorReceta(executor);

      const ordenamientos = filtro.orden
        ? ordenListadoReceta(filtro.orden, filtro.direccion, retiros)
        : [desc(receta.fechaAlta), asc(receta.id)];

      if (filtro.paginarPorPaciente) {
        const [pacientes, [{ totalPacientes }]] = await Promise.all([
          executor
            .selectDistinct({
              idPaciente: receta.idPaciente,
              pacienteApellido: personaPaciente.apellido,
              pacienteNombre: personaPaciente.nombre,
            })
            .from(receta)
            .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
            .innerJoin(
              personaPaciente,
              eq(paciente.idPersona, personaPaciente.id),
            )
            .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
            .where(condiciones)
            .orderBy(
              asc(personaPaciente.apellido),
              asc(personaPaciente.nombre),
              asc(receta.idPaciente),
            )
            .limit(filtro.limit)
            .offset(filtro.offset),
          executor
            .select({
              totalPacientes: count(sql`distinct ${receta.idPaciente}`),
            })
            .from(receta)
            .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
            .innerJoin(
              personaPaciente,
              eq(paciente.idPersona, personaPaciente.id),
            )
            .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
            .where(condiciones),
        ]);

        const idsPaciente = pacientes.map((p) => p.idPaciente);
        if (idsPaciente.length === 0) {
          return { filas: [], total: 0, totalPacientes };
        }

        const filas = await executor
          .select({
            ...columnasReceta(),
            pacienteNombre: personaPaciente.nombre,
            pacienteApellido: personaPaciente.apellido,
            farmacoNombre: farmaco.nombreComercial,
            hospitalNombre: hospital.nombre,
            unidadesPendientes: unidadesPendientesExpr(retiros),
            unidadesRetiradas: sql<number>`coalesce(${retiros.cantidadRetirada}, 0)::int`,
          })
          .from(receta)
          .leftJoin(retiros, eq(retiros.idReceta, receta.id))
          .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
          .innerJoin(
            personaPaciente,
            eq(paciente.idPersona, personaPaciente.id),
          )
          .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
          .innerJoin(hospital, eq(receta.idHospital, hospital.id))
          .where(and(condiciones, inArray(receta.idPaciente, idsPaciente)))
          .orderBy(
            asc(personaPaciente.apellido),
            asc(personaPaciente.nombre),
            asc(receta.idPaciente),
            ...ordenamientos,
          );

        return {
          filas: await conEstadoReceta(executor, filas),
          total: filas.length,
          totalPacientes,
        };
      }

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            ...columnasReceta(),
            pacienteNombre: personaPaciente.nombre,
            pacienteApellido: personaPaciente.apellido,
            farmacoNombre: farmaco.nombreComercial,
            hospitalNombre: hospital.nombre,
            unidadesPendientes: unidadesPendientesExpr(retiros),
            unidadesRetiradas: sql<number>`coalesce(${retiros.cantidadRetirada}, 0)::int`,
          })
          .from(receta)
          .leftJoin(retiros, eq(retiros.idReceta, receta.id))
          .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
          .innerJoin(
            personaPaciente,
            eq(paciente.idPersona, personaPaciente.id),
          )
          .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
          .innerJoin(hospital, eq(receta.idHospital, hospital.id))
          .where(condiciones)
          .orderBy(...ordenamientos)
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor.select({ total: count() }).from(receta).where(condiciones),
      ]);

      return {
        filas: await conEstadoReceta(executor, filas),
        total,
      };
    },

    async obtenerAlertasReceta(input) {
      const retiros = retirosPorReceta(executor);
      const pendientes = unidadesPendientesExpr(retiros);

      const [condiciones, recetas] = await Promise.all([
        // Condición vigente = estudio activo del paciente con estado actual
        // `aceptado`; el vínculo con la condición también tiene que estar
        // activo. La contraindicación se busca en `contraindicado_en`.
        executor
          .selectDistinct({
            id: condicion.id,
            nombre: condicion.nombre,
          })
          .from(contraindicadoEn)
          .innerJoin(condicion, eq(condicion.id, contraindicadoEn.idCondicion))
          .where(
            and(
              eq(contraindicadoEn.idFarmaco, input.idFarmaco),
              isNull(contraindicadoEn.fechaBaja),
              isNull(condicion.fechaBaja),
              sql`EXISTS (
                SELECT 1
                FROM estudio_condicion ec
                JOIN estudio es ON es.id = ec.id_estudio
                WHERE ec.id_condicion = ${condicion.id}
                  AND ec.fecha_baja IS NULL
                  AND es.id_paciente = ${input.idPaciente}
                  AND es.fecha_baja IS NULL
                  AND EXISTS (
                    SELECT 1
                    FROM estado_estudio ee
                    WHERE ee.id_estudio = es.id
                      AND ee.fecha_baja IS NULL
                      AND ee.estado = 'aceptado'
                      AND ee.numero = (
                        SELECT max(ee2.numero)
                        FROM estado_estudio ee2
                        WHERE ee2.id_estudio = es.id
                          AND ee2.fecha_baja IS NULL
                      )
                  )
              )`,
            ),
          )
          .orderBy(asc(condicion.nombre)),
        // Receta no vencida = activa, estado vigente `disponible`, sin vencer y
        // con unidades pendientes (o sin tope de unidades). Solo alerta si
        // existe una interacción farmaco × farmaco activa en cualquier sentido.
        executor
          .select({
            id: receta.id,
            idFarmaco: receta.idFarmaco,
            farmacoNombre: farmaco.nombreComercial,
            fechaVencimiento: receta.fechaVencimiento,
            dosis: receta.dosis,
            unidadesPendientes: pendientes,
          })
          .from(receta)
          .leftJoin(retiros, eq(retiros.idReceta, receta.id))
          .innerJoin(farmaco, eq(farmaco.id, receta.idFarmaco))
          .where(
            and(
              eq(receta.idPaciente, input.idPaciente),
              isNull(receta.fechaBaja),
              sql`EXISTS (
                SELECT 1
                FROM estado_receta er
                WHERE er.id_receta = ${receta.id}
                  AND er.fecha_baja IS NULL
                  AND er.estado = 'disponible'
                  AND er.numero = (
                    SELECT max(er2.numero)
                    FROM estado_receta er2
                    WHERE er2.id_receta = ${receta.id}
                      AND er2.fecha_baja IS NULL
                  )
              )`,
              sql`(${receta.fechaVencimiento} IS NULL OR ${receta.fechaVencimiento} >= ${input.fechaHoy})`,
              sql`(${receta.unidades} IS NULL OR (${receta.unidades} - coalesce(${retiros.cantidadRetirada}, 0)) > 0)`,
              sql`EXISTS (
                SELECT 1
                FROM contraindicado_con cc
                WHERE cc.fecha_baja IS NULL
                  AND (
                    (cc.id_farmaco = ${input.idFarmaco} AND cc.id_farmaco_relacionado = ${receta.idFarmaco})
                    OR (cc.id_farmaco = ${receta.idFarmaco} AND cc.id_farmaco_relacionado = ${input.idFarmaco})
                  )
              )`,
            ),
          )
          .orderBy(asc(farmaco.nombreComercial)),
      ]);

      return { condiciones, recetas };
    },

    async buscarPorId(idLote) {
      const [base] = await executor
        .select(columnasLote())
        .from(lote)
        .innerJoin(farmaco, eq(lote.idFarmaco, farmaco.id))
        .where(and(eq(lote.id, idLote), isNull(lote.fechaBaja)))
        .limit(1);

      if (!base) {
        return undefined;
      }

      const [estado] = await executor
        .select({ estado: estadoLote.estado })
        .from(estadoLote)
        .where(and(eq(estadoLote.idLote, idLote), isNull(estadoLote.fechaBaja)))
        .orderBy(desc(estadoLote.numero))
        .limit(1);

      return { ...base, estado: estado?.estado ?? null };
    },

    async crear(input) {
      // El lote y su estado inicial van juntos: un lote sin estado no se puede
      // dispensar ni listar, y el `check` de stock corre en el mismo INSERT.
      return transaction(async (tx) => {
        const [creado] = await tx
          .insert(lote)
          .values({
            idHospital: input.idHospital,
            codigoLote: input.codigoLote,
            idFarmaco: input.idFarmaco,
            fechaFabricacion: input.fechaFabricacion,
            fechaVencimiento: input.fechaVencimiento,
            cantidad: input.cantidad,
            // El lote nace disponible en su totalidad: `cantidad_disponible`
            // es NOT NULL y arranca en 0, asi que hay que setearlo.
            cantidadDisponible: input.cantidad,
          })
          .returning({ id: lote.id });

        await tx.insert(estadoLote).values({
          idLote: creado.id,
          idUsuario: null,
          estado: ESTADO_INICIAL_LOTE,
        });

        return { id: creado.id };
      });
    },

    async actualizar(input) {
      const [actualizado] = await executor
        .update(lote)
        .set({
          codigoLote: input.codigoLote,
          fechaFabricacion: input.fechaFabricacion,
          fechaVencimiento: input.fechaVencimiento,
          cantidad: input.cantidad,
          cantidadDisponible: sql`least(${lote.cantidadDisponible}, ${input.cantidad})`,
          fechaActualizacion: new Date(),
        })
        .where(
          and(
            eq(lote.id, input.idLote),
            isNull(lote.fechaBaja),
            // No permitir reducir la cantidad por debajo de lo ya retirado.
            sql`${input.cantidad} >= (${lote.cantidad} - ${lote.cantidadDisponible})`,
          ),
        )
        .returning({ id: lote.id });

      return actualizado;
    },

    async registrarEstadoLote(input) {
      const [insertado] = await executor
        .insert(estadoLote)
        .values({
          idLote: input.idLote,
          idUsuario: input.idUsuario,
          estado: input.estado,
        })
        .returning(columnasEstadoLote());

      return insertado;
    },

    async obtenerEstadoLoteActual(idLote) {
      const [actual] = await executor
        .select(columnasEstadoLote())
        .from(estadoLote)
        .where(and(eq(estadoLote.idLote, idLote), isNull(estadoLote.fechaBaja)))
        .orderBy(desc(estadoLote.numero))
        .limit(1);

      return actual;
    },

    descontar(input) {
      return descontarEn(executor, input);
    },

    async crearReceta(input) {
      // Igual que el lote: la receta nace con su estado `disponible`.
      return transaction(async (tx) => {
        const [creada] = await tx
          .insert(receta)
          .values({
            idHospital: input.idHospital,
            idPaciente: input.idPaciente,
            idPersona: input.idPersona,
            idFarmaco: input.idFarmaco,
            unidades: input.unidades,
            dosis: input.dosis,
            descripcion: input.descripcion,
            fechaVencimiento: input.fechaVencimiento,
          })
          .returning({ id: receta.id });

        await tx.insert(estadoReceta).values({
          idReceta: creada.id,
          idUsuario: null,
          estado: ESTADO_INICIAL_RECETA,
        });

        return { id: creada.id };
      });
    },

    async crearRecetas(input) {
      // La tanda es atómica: o se crean todas las recetas con su estado
      // inicial, o no se crea ninguna. El caller (consulta médica) muestra un
      // único error y conserva los borradores.
      return transaction(async (tx) => {
        const creadas = await tx
          .insert(receta)
          .values(
            input.recetas.map((item) => ({
              idHospital: input.idHospital,
              idPaciente: input.idPaciente,
              idPersona: input.idPersona,
              idFarmaco: item.idFarmaco,
              unidades: item.unidades,
              dosis: item.dosis,
              descripcion: item.descripcion,
              fechaVencimiento: item.fechaVencimiento,
            })),
          )
          .returning({ id: receta.id });

        await tx.insert(estadoReceta).values(
          creadas.map((creada) => ({
            idReceta: creada.id,
            idUsuario: null,
            estado: ESTADO_INICIAL_RECETA,
          })),
        );

        return { ids: creadas.map((creada) => creada.id) };
      });
    },

    async actualizarReceta(input) {
      const [actualizada] = await executor
        .update(receta)
        .set({
          idFarmaco: input.idFarmaco,
          unidades: input.unidades,
          dosis: input.dosis,
          descripcion: input.descripcion,
          fechaVencimiento: input.fechaVencimiento,
          fechaActualizacion: new Date(),
        })
        .where(and(eq(receta.id, input.idReceta), isNull(receta.fechaBaja)))
        .returning({ id: receta.id });

      return actualizada;
    },

    async darDeBajaReceta(idReceta) {
      const [baja] = await executor
        .update(receta)
        .set({
          fechaBaja: new Date(),
          fechaActualizacion: new Date(),
        })
        .where(and(eq(receta.id, idReceta), isNull(receta.fechaBaja)))
        .returning({ id: receta.id });

      return baja;
    },

    async obtenerReceta(idReceta) {
      // Mismo shape que `listarRecetas` (`RecetaListado`): los nombres de
      // paciente y farmaco se resuelven con los mismos joins, asi el tipo es
      // unico aun para la transicion de estados.
      const retiros = retirosPorReceta(executor);
      const [base] = await executor
        .select({
          ...columnasReceta(),
          pacienteNombre: personaPaciente.nombre,
          pacienteApellido: personaPaciente.apellido,
          farmacoNombre: farmaco.nombreComercial,
          hospitalNombre: hospital.nombre,
          unidadesPendientes: unidadesPendientesExpr(retiros),
          unidadesRetiradas: sql<number>`coalesce(${retiros.cantidadRetirada}, 0)::int`,
        })
        .from(receta)
        .leftJoin(retiros, eq(retiros.idReceta, receta.id))
        .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
        .innerJoin(personaPaciente, eq(paciente.idPersona, personaPaciente.id))
        .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
        .innerJoin(hospital, eq(receta.idHospital, hospital.id))
        .where(and(eq(receta.id, idReceta), isNull(receta.fechaBaja)))
        .limit(1);

      if (!base) {
        return undefined;
      }

      const historial = await historialReceta(executor, idReceta);
      const vigente = historial.at(-1);

      return {
        ...base,
        estado: vigente?.estado ?? null,
        ultimoCambioEstado: vigente ?? null,
      };
    },

    async obtenerRecetaDetalle(idReceta) {
      const [fila] = await executor
        .select({
          id: receta.id,
          idHospital: receta.idHospital,
          idPaciente: receta.idPaciente,
          idPersona: receta.idPersona,
          unidades: receta.unidades,
          dosis: receta.dosis,
          descripcion: receta.descripcion,
          fechaVencimiento: receta.fechaVencimiento,
          fechaAlta: receta.fechaAlta,
          paciente: {
            nombre: personaPaciente.nombre,
            apellido: personaPaciente.apellido,
            numeroDocumento: personaPaciente.numeroDocumento,
            obraSocial: paciente.obraSocial,
          },
          medico: {
            nombre: personaMedico.nombre,
            apellido: personaMedico.apellido,
            numeroMatricula: medico.numeroMatricula,
          },
          farmaco: {
            nombreComercial: farmaco.nombreComercial,
            descripcion: farmaco.descripcion,
            presentacion: farmaco.presentacion,
            cantidad: farmaco.cantidad,
            unidad: farmaco.unidad,
            laboratorio: farmaco.laboratorio,
          },
          hospital: {
            id: hospital.id,
            nombre: hospital.nombre,
            logoUrl: logoUrlSql(hospital.logoToken),
            cuit: hospital.cuit,
            telefono: hospital.telefono,
            direccion: hospital.direccion,
            ciudad: hospital.ciudad,
            provincia: hospital.provincia,
          },
        })
        .from(receta)
        .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
        .innerJoin(personaPaciente, eq(paciente.idPersona, personaPaciente.id))
        .innerJoin(medico, eq(receta.idPersona, medico.idPersona))
        .innerJoin(personaMedico, eq(medico.idPersona, personaMedico.id))
        .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
        .innerJoin(hospital, eq(receta.idHospital, hospital.id))
        .where(and(eq(receta.id, idReceta), isNull(receta.fechaBaja)))
        .limit(1);

      if (!fila) {
        return undefined;
      }

      const historial = await historialReceta(executor, idReceta);

      return {
        ...fila,
        estado: historial.at(-1)?.estado ?? null,
        historial,
      };
    },

    async registrarEstadoReceta(input) {
      const [insertado] = await executor
        .insert(estadoReceta)
        .values({
          idReceta: input.idReceta,
          idUsuario: input.idUsuario,
          estado: input.estado,
        })
        .returning(columnasEstadoReceta());

      return insertado;
    },

    async dispensarReceta(input) {
      // Descontar el lote, validar el tope de unidades y consumir la receta
      // tienen que ser una sola operacion: si algo falla, ni el stock ni el
      // estado de la receta deben quedar a medias.
      return transaction(async (tx) => {
        // Lock de la receta: serializa dos dispensaciones concurrentes de la
        // misma receta, asi el tope de unidades no se evalua dos veces con el
        // mismo saldo. El `UPDATE` del lote ya trae su propio guard para el stock.
        const [recetaActual] = await tx
          .select({ unidades: receta.unidades })
          .from(receta)
          .where(and(eq(receta.id, input.idReceta), isNull(receta.fechaBaja)))
          .for('update');

        if (!recetaActual) {
          // El service ya valido que existe y es utilizable; si desaparecio
          // entre medio no hay nada que descontar.
          return { dispensado: false, motivo: 'excede' };
        }

        const [retirado] = await tx
          .select({
            total: sql<number>`coalesce(sum(${retiro.cantidad}), 0)::int`,
          })
          .from(retiro)
          .where(
            and(eq(retiro.idReceta, input.idReceta), isNull(retiro.fechaBaja)),
          );

        const pendientesAntes =
          recetaActual.unidades === null
            ? null
            : recetaActual.unidades - (retirado?.total ?? 0);

        if (pendientesAntes !== null && input.cantidad > pendientesAntes) {
          return { dispensado: false, motivo: 'excede' };
        }

        const descuento = await descontarEn(tx, {
          idLote: input.idLote,
          cantidad: input.cantidad,
        });
        if (!descuento.descontado) {
          return { dispensado: false, motivo: 'stock' };
        }

        const unidadesPendientes =
          pendientesAntes === null ? null : pendientesAntes - input.cantidad;

        // El retiro referencia el estado vigente de la receta. Solo se crea un
        // estado `consumida` cuando este retiro agota las unidades: los retiros
        // parciales no cambian el estado de disponibilidad.
        let numeroEstadoReceta: number;
        if (unidadesPendientes === 0) {
          const [estado] = await tx
            .insert(estadoReceta)
            .values({
              idReceta: input.idReceta,
              idUsuario: input.idUsuario,
              estado: 'consumida',
            })
            .returning({ numero: estadoReceta.numero });
          numeroEstadoReceta = estado.numero;
        } else {
          const [vigente] = await tx
            .select({ numero: estadoReceta.numero })
            .from(estadoReceta)
            .where(
              and(
                eq(estadoReceta.idReceta, input.idReceta),
                isNull(estadoReceta.fechaBaja),
              ),
            )
            .orderBy(desc(estadoReceta.numero))
            .limit(1);
          numeroEstadoReceta = vigente.numero;
        }

        const [creado] = await tx
          .insert(retiro)
          .values({
            idLote: input.idLote,
            idReceta: input.idReceta,
            numeroEstadoReceta,
            cantidad: input.cantidad,
            fechaRetiro: input.fechaRetiro,
            observacion: input.observacion,
          })
          .returning({ id: retiro.id });

        return {
          dispensado: true,
          id: creado.id,
          cantidadDisponible: descuento.cantidadDisponible,
          unidadesPendientes,
          consumida: unidadesPendientes === 0,
        };
      });
    },
  };
}

/**
 * Estado vigente de cada lote de la pagina, en una segunda consulta. Se descarta
 * el `LEFT JOIN LATERAL` que podria resolverlo en una: aca el `count` ya es una
 * consulta aparte y el lateral obligaria a arrastrarlo tambien. Ordenar por
 * `numero` descendente hace que la primera fila de cada lote sea la vigente.
 */
async function conEstadoLote<T extends { id: string }>(
  executor: Executor,
  filas: T[],
): Promise<(T & { estado: EstadoLote | null })[]> {
  const ids = filas.map((fila) => fila.id);
  if (ids.length === 0) {
    return filas.map((fila) => ({ ...fila, estado: null }));
  }

  const estados = await executor
    .select({ idLote: estadoLote.idLote, ...columnasEstadoLote() })
    .from(estadoLote)
    .where(and(inArray(estadoLote.idLote, ids), isNull(estadoLote.fechaBaja)))
    .orderBy(desc(estadoLote.numero));

  const vigente = new Map<string, EstadoLote>();
  for (const estado of estados) {
    if (!vigente.has(estado.idLote)) {
      vigente.set(estado.idLote, estado.estado);
    }
  }

  return filas.map((fila) => ({
    ...fila,
    estado: vigente.get(fila.id) ?? null,
  }));
}

async function conEstadoReceta<T extends { id: string }>(
  executor: Executor,
  filas: T[],
): Promise<
  (T & {
    estado: EstadoReceta | null;
    ultimoCambioEstado: CambioEstadoReceta | null;
  })[]
> {
  const ids = filas.map((fila) => fila.id);
  if (ids.length === 0) {
    return filas.map((fila) => ({
      ...fila,
      estado: null,
      ultimoCambioEstado: null,
    }));
  }

  const estados = await executor
    .select({
      idReceta: estadoReceta.idReceta,
      ...columnasEstadoReceta(),
      usuarioNombre: personaEstado.nombre,
      usuarioApellido: personaEstado.apellido,
    })
    .from(estadoReceta)
    .leftJoin(usuario, eq(usuario.id, estadoReceta.idUsuario))
    .leftJoin(personaEstado, eq(personaEstado.id, usuario.idPersona))
    .where(
      and(inArray(estadoReceta.idReceta, ids), isNull(estadoReceta.fechaBaja)),
    )
    .orderBy(desc(estadoReceta.numero));

  const vigente = new Map<string, CambioEstadoReceta>();
  for (const estado of estados) {
    if (!vigente.has(estado.idReceta)) {
      const { idReceta, ...cambio } = estado;
      vigente.set(idReceta, cambio);
    }
  }

  return filas.map((fila) => {
    const ultimoCambioEstado = vigente.get(fila.id) ?? null;
    return {
      ...fila,
      estado: ultimoCambioEstado?.estado ?? null,
      ultimoCambioEstado,
    };
  });
}
