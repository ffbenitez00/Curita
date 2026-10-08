import { and, asc, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import type { Executor } from '../../db.js';
import {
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
} from '../../db/schema/index.js';
import { estadoLoteEnum } from '../../db/schema/lote.js';
import { estadoRecetaEnum } from '../../db/schema/receta.js';

// `persona` se une dos veces (paciente y medico): alias obligatorios.
const personaPaciente = alias(persona, 'persona_paciente');
const personaMedico = alias(persona, 'persona_medico');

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

export type LoteListado = {
  id: string;
  idHospital: string;
  idFarmaco: string;
  fechaFabricacion: Date | null;
  fechaVencimiento: Date | null;
  cantidad: number;
  cantidadDisponible: number;
  /** Estado vigente. Null si el lote no tiene estados activos. */
  estado: EstadoLote | null;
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
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  /** `timestamptz` de emision: el listado muestra la fecha de la receta. */
  fechaAlta: Date;
  estado: EstadoReceta | null;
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
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  fechaVencimiento: string | null;
  fechaAlta: Date;
  estado: EstadoReceta | null;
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
  limit: number;
  offset: number;
};

export type ListarRecetaInput = {
  idHospital: string;
  idFarmaco?: string;
  idPaciente?: string;
  limit: number;
  offset: number;
};

export type CrearLoteInput = {
  idHospital: string;
  idFarmaco: string;
  fechaFabricacion: Date | null;
  fechaVencimiento: Date | null;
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

/**
 * `cantidadDisponible: null` cuando el `UPDATE` con guard no toca ninguna fila:
 * el stock real habria que releerlo y para el 409 al cliente no hace falta.
 */
export type DescontarResultado =
  | { descontado: true; cantidadDisponible: number }
  | { descontado: false; cantidadDisponible: null };

export type RegistrarRetiroInput = {
  idLote: string;
  idReceta: string | null;
  idUsuario: string;
  cantidad: number;
  fechaRetiro: string;
  observacion: string | null;
};

export type RegistrarRetiroResultado =
  | { id: string; descontado: true; cantidadDisponible: number }
  | { id: null; descontado: false; cantidadDisponible: null };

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
  listarRecetas(
    input: ListarRecetaInput,
  ): Promise<{ filas: RecetaListado[]; total: number }>;
  buscarPorId(idLote: string): Promise<LoteListado | undefined>;
  crear(input: CrearLoteInput): Promise<{ id: string }>;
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
  obtenerReceta(idReceta: string): Promise<RecetaListado | undefined>;
  obtenerRecetaDetalle(idReceta: string): Promise<RecetaDetalle | undefined>;
  registrarEstadoReceta(input: {
    idReceta: string;
    idUsuario: string;
    estado: EstadoReceta;
  }): Promise<EstadoRecetaActual>;
  registrarRetiro(
    input: RegistrarRetiroInput,
  ): Promise<RegistrarRetiroResultado>;
}

function condicionesLote(filtro: ListarLoteInput): SQL {
  const condiciones: SQL[] = [
    eq(lote.idHospital, filtro.idHospital),
    isNull(lote.fechaBaja),
  ];

  if (filtro.idFarmaco) {
    condiciones.push(eq(lote.idFarmaco, filtro.idFarmaco));
  }

  return and(...condiciones)!;
}

function condicionesReceta(filtro: ListarRecetaInput): SQL {
  const condiciones: SQL[] = [
    eq(receta.idHospital, filtro.idHospital),
    isNull(receta.fechaBaja),
  ];

  if (filtro.idFarmaco) {
    condiciones.push(eq(receta.idFarmaco, filtro.idFarmaco));
  }
  if (filtro.idPaciente) {
    condiciones.push(eq(receta.idPaciente, filtro.idPaciente));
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

function columnasLote() {
  return {
    id: lote.id,
    idHospital: lote.idHospital,
    idFarmaco: lote.idFarmaco,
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

export function createLoteRepository(
  executor: Executor,
  transaction: TransactionRunner,
): LoteRepository {
  return {
    async listar(filtro) {
      const condiciones = condicionesLote(filtro);

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select(columnasLote())
          .from(lote)
          .where(condiciones)
          .orderBy(asc(lote.fechaVencimiento), asc(lote.id))
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor.select({ total: count() }).from(lote).where(condiciones),
      ]);

      return {
        filas: await conEstadoLote(executor, filas),
        total,
      };
    },

    async listarRecetas(filtro) {
      const condiciones = condicionesReceta(filtro);

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            ...columnasReceta(),
            pacienteNombre: personaPaciente.nombre,
            pacienteApellido: personaPaciente.apellido,
            farmacoNombre: farmaco.nombreComercial,
          })
          .from(receta)
          .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
          .innerJoin(
            personaPaciente,
            eq(paciente.idPersona, personaPaciente.id),
          )
          .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
          .where(condiciones)
          .orderBy(desc(receta.fechaAlta), asc(receta.id))
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor.select({ total: count() }).from(receta).where(condiciones),
      ]);

      return {
        filas: await conEstadoReceta(executor, filas),
        total,
      };
    },

    async buscarPorId(idLote) {
      const [base] = await executor
        .select(columnasLote())
        .from(lote)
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
      // despachar ni listar, y el `check` de stock corre en el mismo INSERT.
      return transaction(async (tx) => {
        const [creado] = await tx
          .insert(lote)
          .values({
            idHospital: input.idHospital,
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

    async obtenerReceta(idReceta) {
      // Mismo shape que `listarRecetas` (`RecetaListado`): los nombres de
      // paciente y farmaco se resuelven con los mismos joins, asi el tipo es
      // unico aun para la transicion de estados.
      const [base] = await executor
        .select({
          ...columnasReceta(),
          pacienteNombre: personaPaciente.nombre,
          pacienteApellido: personaPaciente.apellido,
          farmacoNombre: farmaco.nombreComercial,
        })
        .from(receta)
        .innerJoin(paciente, eq(receta.idPaciente, paciente.idPersona))
        .innerJoin(personaPaciente, eq(paciente.idPersona, personaPaciente.id))
        .innerJoin(farmaco, eq(receta.idFarmaco, farmaco.id))
        .where(and(eq(receta.id, idReceta), isNull(receta.fechaBaja)))
        .limit(1);

      if (!base) {
        return undefined;
      }

      const [estado] = await executor
        .select({ estado: estadoReceta.estado })
        .from(estadoReceta)
        .where(
          and(
            eq(estadoReceta.idReceta, idReceta),
            isNull(estadoReceta.fechaBaja),
          ),
        )
        .orderBy(desc(estadoReceta.numero))
        .limit(1);

      return { ...base, estado: estado?.estado ?? null };
    },

    async obtenerRecetaDetalle(idReceta) {
      const [fila] = await executor
        .select({
          id: receta.id,
          idHospital: receta.idHospital,
          idPaciente: receta.idPaciente,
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

      const [estado] = await executor
        .select({ estado: estadoReceta.estado })
        .from(estadoReceta)
        .where(
          and(
            eq(estadoReceta.idReceta, idReceta),
            isNull(estadoReceta.fechaBaja),
          ),
        )
        .orderBy(desc(estadoReceta.numero))
        .limit(1);

      return { ...fila, estado: estado?.estado ?? null };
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

    async registrarRetiro(input) {
      // Descontar, marcar la receta como consumida y asentar el retiro tienen
      // que ser una sola operacion: si el retiro falla, el stock tiene que
      // volver a su valor anterior.
      return transaction(async (tx) => {
        const descuento = await descontarEn(tx, input);

        if (!descuento.descontado) {
          return { id: null, descontado: false, cantidadDisponible: null };
        }

        // La FK compuesta (id_receta, numero_estado_receta) obliga a que ambas
        // columnas vayan juntas o esten en NULL a la vez: sin receta no se
        // escribe ninguna de las dos.
        let numeroEstadoReceta: number | null = null;
        if (input.idReceta) {
          const [estado] = await tx
            .insert(estadoReceta)
            .values({
              idReceta: input.idReceta,
              idUsuario: input.idUsuario,
              estado: 'consumida',
            })
            .returning({ numero: estadoReceta.numero });

          numeroEstadoReceta = estado.numero;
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
          id: creado.id,
          descontado: true,
          cantidadDisponible: descuento.cantidadDisponible,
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
): Promise<(T & { estado: EstadoReceta | null })[]> {
  const ids = filas.map((fila) => fila.id);
  if (ids.length === 0) {
    return filas.map((fila) => ({ ...fila, estado: null }));
  }

  const estados = await executor
    .select({ idReceta: estadoReceta.idReceta, ...columnasEstadoReceta() })
    .from(estadoReceta)
    .where(
      and(inArray(estadoReceta.idReceta, ids), isNull(estadoReceta.fechaBaja)),
    )
    .orderBy(desc(estadoReceta.numero));

  const vigente = new Map<string, EstadoReceta>();
  for (const estado of estados) {
    if (!vigente.has(estado.idReceta)) {
      vigente.set(estado.idReceta, estado.estado);
    }
  }

  return filas.map((fila) => ({
    ...fila,
    estado: vigente.get(fila.id) ?? null,
  }));
}
