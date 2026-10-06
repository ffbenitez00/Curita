import { and, asc, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  condicion,
  estadoEstudio,
  estudio,
  estudioCondicion,
} from '../../db/schema/index.js';
import { estadoEstudioEnum } from '../../db/schema/estudio.js';

export type EstadoEstudio = (typeof estadoEstudioEnum.enumValues)[number];

/**
 * Estado con el que nace un estudio. Vive en el repositorio porque es el valor
 * que se inserta en `estado_estudio` al crearlo; el servicio lo importa para
 * tratar como `pendiente` un estudio sin estados activos.
 */
export const ESTADO_INICIAL_ESTUDIO: EstadoEstudio = 'pendiente';

export type EstadoEstudioActual = {
  numero: number;
  estado: EstadoEstudio;
  idUsuario: string | null;
  fecha: Date;
};

export type ListarEstudioInput = {
  idPaciente?: string;
  idHospital?: string;
  limit: number;
  offset: number;
};

/**
 * Un estudio del listado mas su estado vigente. `estado` es null si el estudio
 * no tiene ninguna fila activa en `estado_estudio`: no deberia ocurrir porque
 * `crear` las inserta en la misma transaccion, pero la API no lo oculta.
 */
export type EstudioFila = {
  id: string;
  idPaciente: string;
  idHospital: string | null;
  descripcion: string;
  adjuntoUrl: string | null;
  fechaAlta: Date;
  estado: EstadoEstudio | null;
  numeroEstado: number | null;
};

export type CrearEstudioInput = {
  idPaciente: string;
  idHospital: string | null;
  descripcion: string;
  adjuntoUrl: string | null;
  idCondiciones: string[];
};

export type CondicionListada = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
};

/**
 * Lo inyecta `estudio.dependencies.ts` para que el repositorio no abra
 * conexiones por su cuenta. Mismo contrato que el de `profesional`.
 */
export type TransactionRunner = <T>(
  fn: (tx: Executor) => Promise<T>,
) => Promise<T>;

export interface EstudioRepository {
  listar(
    input: ListarEstudioInput,
  ): Promise<{ filas: EstudioFila[]; total: number }>;
  crear(input: CrearEstudioInput): Promise<{ id: string }>;
  /**
   * Inserta un estado y devuelve la fila completa. El plan declaraba solo
   * `{ numero }`, pero el servicio necesita tambien `estado` e `idUsuario` para
   * armar la respuesta, y la fecha la resuelve el default de la base.
   */
  registrarEstado(input: {
    idEstudio: string;
    idUsuario: string | null;
    estado: EstadoEstudio;
  }): Promise<EstadoEstudioActual>;
  obtenerEstadoActual(
    idEstudio: string,
  ): Promise<EstadoEstudioActual | undefined>;
  listarCondiciones(): Promise<CondicionListada[]>;
  asociarCondicion(input: {
    idEstudio: string;
    idCondicion: string;
  }): Promise<void>;
}

function condicionesListado(filtro: ListarEstudioInput): SQL | undefined {
  const condiciones: SQL[] = [];

  if (filtro.idPaciente) {
    condiciones.push(eq(estudio.idPaciente, filtro.idPaciente));
  }
  if (filtro.idHospital) {
    condiciones.push(eq(estudio.idHospital, filtro.idHospital));
  }

  return condiciones.length > 0 ? and(...condiciones) : undefined;
}

async function asociarCondicion(
  executor: Executor,
  idEstudio: string,
  idCondicion: string,
): Promise<void> {
  // `ON CONFLICT DO NOTHING` sin destino cubre tambien el indice parcial
  // `estudio_condicion_asignacion_activa_idx`: repetir una condicion en el
  // mismo request no es un error.
  await executor
    .insert(estudioCondicion)
    .values({ idEstudio, idCondicion })
    .onConflictDoNothing();
}

export function createEstudioRepository(
  executor: Executor,
  transaction: TransactionRunner,
): EstudioRepository {
  return {
    async listar(filtro) {
      const condiciones = condicionesListado(filtro);

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            id: estudio.id,
            idPaciente: estudio.idPaciente,
            idHospital: estudio.idHospital,
            descripcion: estudio.descripcion,
            adjuntoUrl: estudio.adjuntoUrl,
            fechaAlta: estudio.fechaAlta,
          })
          .from(estudio)
          .where(condiciones)
          .orderBy(desc(estudio.fechaAlta), desc(estudio.id))
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor.select({ total: count() }).from(estudio).where(condiciones),
      ]);

      // El estado vigente se resuelve con una segunda consulta en vez de un
      // lateral join: `estado_estudio` tiene PK (id_estudio, numero), asi que un
      // join multiplicaria cada estudio por su cantidad de estados. Ordenar por
      // `numero` descendente hace que, dentro de cada estudio, la primera fila
      // encontrada sea la de mayor numero.
      const ids = filas.map((fila) => fila.id);
      const estados = ids.length
        ? await executor
            .select({
              idEstudio: estadoEstudio.idEstudio,
              numero: estadoEstudio.numero,
              estado: estadoEstudio.estado,
            })
            .from(estadoEstudio)
            .where(
              and(
                inArray(estadoEstudio.idEstudio, ids),
                isNull(estadoEstudio.fechaBaja),
              ),
            )
            .orderBy(desc(estadoEstudio.numero))
        : [];

      const vigentePorEstudio = new Map<
        string,
        { numero: number; estado: EstadoEstudio }
      >();
      for (const estado of estados) {
        if (!vigentePorEstudio.has(estado.idEstudio)) {
          vigentePorEstudio.set(estado.idEstudio, {
            numero: estado.numero,
            estado: estado.estado,
          });
        }
      }

      return {
        filas: filas.map((fila) => ({
          ...fila,
          estado: vigentePorEstudio.get(fila.id)?.estado ?? null,
          numeroEstado: vigentePorEstudio.get(fila.id)?.numero ?? null,
        })),
        total,
      };
    },

    async crear(input) {
      // La transaccion es del repositorio porque es el unico lugar donde los
      // tres inserts pueden ser atomicos: un estudio sin estado inicial ni
      // condiciones asociadas dejaria el listado inconsistente.
      return transaction(async (tx) => {
        const [creado] = await tx
          .insert(estudio)
          .values({
            idPaciente: input.idPaciente,
            idHospital: input.idHospital,
            descripcion: input.descripcion,
            adjuntoUrl: input.adjuntoUrl,
          })
          .returning({ id: estudio.id });

        await tx.insert(estadoEstudio).values({
          idEstudio: creado.id,
          idUsuario: null,
          estado: ESTADO_INICIAL_ESTUDIO,
        });

        for (const idCondicion of input.idCondiciones) {
          await asociarCondicion(tx, creado.id, idCondicion);
        }

        return { id: creado.id };
      });
    },

    async registrarEstado(input) {
      const [insertado] = await executor
        .insert(estadoEstudio)
        .values({
          idEstudio: input.idEstudio,
          idUsuario: input.idUsuario,
          estado: input.estado,
        })
        .returning({
          numero: estadoEstudio.numero,
          estado: estadoEstudio.estado,
          idUsuario: estadoEstudio.idUsuario,
          fecha: estadoEstudio.fechaAlta,
        });

      return insertado;
    },

    async obtenerEstadoActual(idEstudio) {
      const [actual] = await executor
        .select({
          numero: estadoEstudio.numero,
          estado: estadoEstudio.estado,
          idUsuario: estadoEstudio.idUsuario,
          fecha: estadoEstudio.fechaAlta,
        })
        .from(estadoEstudio)
        .where(
          and(
            eq(estadoEstudio.idEstudio, idEstudio),
            isNull(estadoEstudio.fechaBaja),
          ),
        )
        .orderBy(desc(estadoEstudio.numero))
        .limit(1);

      return actual;
    },

    listarCondiciones() {
      return executor
        .select({
          id: condicion.id,
          nombre: condicion.nombre,
          tipo: condicion.tipo,
          descripcion: condicion.descripcion,
        })
        .from(condicion)
        .where(isNull(condicion.fechaBaja))
        .orderBy(asc(condicion.nombre));
    },

    async asociarCondicion({ idEstudio, idCondicion }) {
      await asociarCondicion(executor, idEstudio, idCondicion);
    },
  };
}
