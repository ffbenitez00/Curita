import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  condicion,
  estadoEstudio,
  estudio,
  estudioAdjunto,
  estudioCondicion,
  paciente,
  persona,
  usuario,
} from '../../db/schema/index.js';
import { estadoEstudioEnum } from '../../db/schema/estudio.js';
import { ordenar, ordenarTexto, type DireccionOrden } from '../../lib/orden.js';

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
  observacion: string | null;
  fecha: Date;
};

export type ListarEstudioInput = {
  idPaciente?: string;
  idHospital?: string;
  /** Estado vigente del estudio. */
  estado?: EstadoEstudio;
  /** Filtro por documento del paciente (verificacion en recepcion). */
  numeroDocumento?: number;
  /** Busqueda por nombre, apellido o documento. */
  search?: string;
  idCondicion?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  orden?: string;
  direccion?: DireccionOrden;
  limit: number;
  offset: number;
};

/** Archivo ya validado y movido al directorio privado. */
export type AdjuntoEstudioInput = {
  clave: string;
  nombreOriginal: string;
  mime: string;
  tamano: number;
};

export type AdjuntoEstudio = {
  id: string;
  nombreOriginal: string;
  mime: string;
  tamano: number;
  fechaAlta: Date;
};

export type AdjuntoEstudioDescarga = AdjuntoEstudio & { clave: string };

export type CondicionEstudio = {
  id: string;
  nombre: string;
  tipo: string | null;
};

export type HistorialEstudio = {
  numero: number;
  estado: EstadoEstudio;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  observacion: string | null;
  fecha: Date;
};

/**
 * Un estudio del listado con la identidad del paciente y su estado vigente.
 * Los datos del paciente se resuelven en el server para que la pantalla de
 * verificacion no tenga que hacer una consulta por fila. `estado` y
 * `numeroEstado` son null si el estudio no tiene filas activas: no deberia
 * ocurrir porque `crear` las inserta en la misma transaccion, pero la API no lo
 * oculta.
 */
export type EstudioFila = {
  id: string;
  idPaciente: string;
  idHospital: string | null;
  descripcion: string;
  fechaEstudio: string | null;
  observaciones: string | null;
  adjuntoUrl: string | null;
  fechaAlta: Date;
  pacienteNombre: string;
  pacienteApellido: string;
  pacienteNumeroDocumento: number;
  estado: EstadoEstudio | null;
  numeroEstado: number | null;
  cantidadAdjuntos: number;
};

export type EstudioDetalle = EstudioFila & {
  condiciones: CondicionEstudio[];
  adjuntos: AdjuntoEstudio[];
  historial: HistorialEstudio[];
};

export type CrearEstudioInput = {
  idPaciente: string;
  idHospital: string | null;
  descripcion: string;
  fechaEstudio: string | null;
  observaciones: string | null;
  adjuntoUrl: string | null;
  idCondiciones: string[];
  adjuntos: AdjuntoEstudioInput[];
  idUsuario: string | null;
};

export type ActualizarEstudioInput = {
  id: string;
  descripcion?: string;
  fechaEstudio?: string | null;
  observaciones?: string | null;
  idCondiciones?: string[];
  adjuntosAgregar?: AdjuntoEstudioInput[];
  idsAdjuntosEliminar?: string[];
};

export type ActualizarEstudioResultado = {
  id: string;
  /** Claves de adjuntos que quedaron dados de baja y hay que borrar del disco. */
  clavesEliminadas: string[];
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
  obtener(id: string): Promise<EstudioDetalle | undefined>;
  actualizar(
    input: ActualizarEstudioInput,
  ): Promise<ActualizarEstudioResultado | undefined>;
  darDeBaja(id: string): Promise<{ claves: string[] } | undefined>;
  /**
   * Inserta un estado y devuelve la fila completa. El plan declaraba solo
   * `{ numero }`, pero el servicio necesita tambien `estado` e `idUsuario` para
   * armar la respuesta, y la fecha la resuelve el default de la base.
   */
  registrarEstado(input: {
    idEstudio: string;
    idUsuario: string | null;
    estado: EstadoEstudio;
    observacion?: string | null;
  }): Promise<EstadoEstudioActual>;
  obtenerEstadoActual(
    idEstudio: string,
  ): Promise<EstadoEstudioActual | undefined>;
  /** Ids de condiciones que no existen o estan dadas de baja. */
  condicionesInvalidas(ids: string[]): Promise<string[]>;
  listarCondicionesActivas(): Promise<CondicionEstudio[]>;
  obtenerAdjunto(
    idEstudio: string,
    idAdjunto: string,
  ): Promise<AdjuntoEstudioDescarga | undefined>;
}

const ADJUNTOS_COUNT = sql<number>`(
  SELECT count(*)
  FROM estudio_adjunto a
  WHERE a.id_estudio = ${estudio.id}
    AND a.fecha_baja IS NULL
)`;

function condicionesListado(filtro: ListarEstudioInput): SQL | undefined {
  const condiciones: SQL[] = [isNull(estudio.fechaBaja)];

  if (filtro.idPaciente) {
    condiciones.push(eq(estudio.idPaciente, filtro.idPaciente));
  }
  if (filtro.idHospital) {
    condiciones.push(eq(estudio.idHospital, filtro.idHospital));
  }
  if (filtro.numeroDocumento !== undefined) {
    condiciones.push(eq(persona.numeroDocumento, filtro.numeroDocumento));
  }
  if (filtro.search) {
    const patron = `%${filtro.search}%`;
    condiciones.push(
      or(
        ilike(persona.nombre, patron),
        ilike(persona.apellido, patron),
        sql`CAST(${persona.numeroDocumento} AS text) ILIKE ${patron}`,
      ) as SQL,
    );
  }
  if (filtro.idCondicion) {
    condiciones.push(
      sql`EXISTS (
        SELECT 1
        FROM estudio_condicion ec
        WHERE ec.id_estudio = ${estudio.id}
          AND ec.id_condicion = ${filtro.idCondicion}
          AND ec.fecha_baja IS NULL
      )`,
    );
  }
  if (filtro.fechaDesde) {
    condiciones.push(gte(estudio.fechaEstudio, filtro.fechaDesde));
  }
  if (filtro.fechaHasta) {
    condiciones.push(lte(estudio.fechaEstudio, filtro.fechaHasta));
  }
  if (filtro.estado) {
    // El estado que filtra es el vigente (mayor `numero` activo), no cualquier
    // estado historico del estudio.
    condiciones.push(
      sql`EXISTS (
        SELECT 1
        FROM estado_estudio e
        WHERE e.id_estudio = ${estudio.id}
          AND e.fecha_baja IS NULL
          AND e.estado = ${filtro.estado}
          AND e.numero = (
            SELECT max(e2.numero)
            FROM estado_estudio e2
            WHERE e2.id_estudio = ${estudio.id}
              AND e2.fecha_baja IS NULL
          )
      )`,
    );
  }

  return condiciones.length > 0 ? and(...condiciones) : undefined;
}

/** Estado vigente (mayor `numero` activo) como valor ordenable. */
const ESTADO_VIGENTE_ORDEN = sql`(
  SELECT e.estado
  FROM estado_estudio e
  WHERE e.id_estudio = ${estudio.id}
    AND e.fecha_baja IS NULL
  ORDER BY e.numero DESC
  LIMIT 1
)`;

function ordenListadoEstudio(
  orden: string,
  direccion: DireccionOrden | undefined,
): SQL[] {
  const desempate = ordenar(estudio.id, 'asc');

  switch (orden) {
    case 'estudio':
      return [
        ordenarTexto(estudio.descripcion, direccion),
        ordenar(estudio.fechaAlta, direccion),
        desempate,
      ];
    case 'fecha':
      return [ordenar(estudio.fechaEstudio, direccion), desempate];
    case 'estado':
      return [ordenarTexto(ESTADO_VIGENTE_ORDEN, direccion), desempate];
    case 'adjunto':
      return [ordenar(ADJUNTOS_COUNT, direccion), desempate];
    case 'apellido':
      return [
        ordenarTexto(persona.apellido, direccion),
        ordenarTexto(persona.nombre, direccion),
        desempate,
      ];
    case 'nombre':
      return [
        ordenarTexto(persona.nombre, direccion),
        ordenarTexto(persona.apellido, direccion),
        desempate,
      ];
    default:
      return [
        ordenarTexto(persona.apellido, direccion),
        ordenarTexto(persona.nombre, direccion),
        desempate,
      ];
  }
}

async function asociarCondiciones(
  executor: Executor,
  idEstudio: string,
  idsCondicion: string[],
): Promise<void> {
  if (idsCondicion.length === 0) return;
  // `ON CONFLICT DO NOTHING` sin destino cubre tambien el indice parcial
  // `estudio_condicion_asignacion_activa_idx`: repetir una condicion en el
  // mismo request no es un error.
  await executor
    .insert(estudioCondicion)
    .values(idsCondicion.map((idCondicion) => ({ idEstudio, idCondicion })))
    .onConflictDoNothing();
}

export function createEstudioRepository(
  executor: Executor,
  transaction: TransactionRunner,
): EstudioRepository {
  return {
    async listar(filtro) {
      const condiciones = condicionesListado(filtro);

      const ordenamientos = filtro.orden
        ? ordenListadoEstudio(filtro.orden, filtro.direccion)
        : [desc(estudio.fechaAlta), desc(estudio.id)];

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            id: estudio.id,
            idPaciente: estudio.idPaciente,
            idHospital: estudio.idHospital,
            descripcion: estudio.descripcion,
            fechaEstudio: estudio.fechaEstudio,
            observaciones: estudio.observaciones,
            adjuntoUrl: estudio.adjuntoUrl,
            fechaAlta: estudio.fechaAlta,
            pacienteNombre: persona.nombre,
            pacienteApellido: persona.apellido,
            pacienteNumeroDocumento: persona.numeroDocumento,
            cantidadAdjuntos: ADJUNTOS_COUNT,
          })
          .from(estudio)
          .innerJoin(paciente, eq(paciente.idPersona, estudio.idPaciente))
          .innerJoin(persona, eq(persona.id, paciente.idPersona))
          .where(condiciones)
          .orderBy(...ordenamientos)
          .limit(filtro.limit)
          .offset(filtro.offset),
        executor
          .select({ total: count() })
          .from(estudio)
          .innerJoin(paciente, eq(paciente.idPersona, estudio.idPaciente))
          .innerJoin(persona, eq(persona.id, paciente.idPersona))
          .where(condiciones),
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
          cantidadAdjuntos: Number(fila.cantidadAdjuntos),
          estado: vigentePorEstudio.get(fila.id)?.estado ?? null,
          numeroEstado: vigentePorEstudio.get(fila.id)?.numero ?? null,
        })),
        total,
      };
    },

    async crear(input) {
      // La transaccion es del repositorio porque es el unico lugar donde los
      // inserts pueden ser atomicos: un estudio sin estado inicial, condiciones
      // ni adjuntos dejaria el listado inconsistente.
      return transaction(async (tx) => {
        const [creado] = await tx
          .insert(estudio)
          .values({
            idPaciente: input.idPaciente,
            idHospital: input.idHospital,
            descripcion: input.descripcion,
            fechaEstudio: input.fechaEstudio,
            observaciones: input.observaciones,
            adjuntoUrl: input.adjuntoUrl,
          })
          .returning({ id: estudio.id });

        await tx.insert(estadoEstudio).values({
          idEstudio: creado.id,
          idUsuario: input.idUsuario,
          estado: ESTADO_INICIAL_ESTUDIO,
        });

        await asociarCondiciones(tx, creado.id, input.idCondiciones);

        if (input.adjuntos.length > 0) {
          await tx.insert(estudioAdjunto).values(
            input.adjuntos.map((adjunto) => ({
              idEstudio: creado.id,
              ...adjunto,
            })),
          );
        }

        return { id: creado.id };
      });
    },

    async obtener(id) {
      const [fila] = await executor
        .select({
          id: estudio.id,
          idPaciente: estudio.idPaciente,
          idHospital: estudio.idHospital,
          descripcion: estudio.descripcion,
          fechaEstudio: estudio.fechaEstudio,
          observaciones: estudio.observaciones,
          adjuntoUrl: estudio.adjuntoUrl,
          fechaAlta: estudio.fechaAlta,
          pacienteNombre: persona.nombre,
          pacienteApellido: persona.apellido,
          pacienteNumeroDocumento: persona.numeroDocumento,
        })
        .from(estudio)
        .innerJoin(paciente, eq(paciente.idPersona, estudio.idPaciente))
        .innerJoin(persona, eq(persona.id, paciente.idPersona))
        .where(and(eq(estudio.id, id), isNull(estudio.fechaBaja)))
        .limit(1);

      if (!fila) return undefined;

      const [condiciones, adjuntos, historial] = await Promise.all([
        executor
          .select({
            id: condicion.id,
            nombre: condicion.nombre,
            tipo: condicion.tipo,
          })
          .from(estudioCondicion)
          .innerJoin(condicion, eq(condicion.id, estudioCondicion.idCondicion))
          .where(
            and(
              eq(estudioCondicion.idEstudio, id),
              isNull(estudioCondicion.fechaBaja),
            ),
          )
          .orderBy(ordenarTexto(condicion.nombre)),
        executor
          .select({
            id: estudioAdjunto.id,
            nombreOriginal: estudioAdjunto.nombreOriginal,
            mime: estudioAdjunto.mime,
            tamano: estudioAdjunto.tamano,
            fechaAlta: estudioAdjunto.fechaAlta,
          })
          .from(estudioAdjunto)
          .where(
            and(
              eq(estudioAdjunto.idEstudio, id),
              isNull(estudioAdjunto.fechaBaja),
            ),
          )
          .orderBy(estudioAdjunto.fechaAlta),
        executor
          .select({
            numero: estadoEstudio.numero,
            estado: estadoEstudio.estado,
            idUsuario: estadoEstudio.idUsuario,
            usuarioNombre: persona.nombre,
            usuarioApellido: persona.apellido,
            observacion: estadoEstudio.observacion,
            fecha: estadoEstudio.fechaAlta,
          })
          .from(estadoEstudio)
          .leftJoin(usuario, eq(usuario.id, estadoEstudio.idUsuario))
          .leftJoin(persona, eq(persona.id, usuario.idPersona))
          .where(
            and(
              eq(estadoEstudio.idEstudio, id),
              isNull(estadoEstudio.fechaBaja),
            ),
          )
          .orderBy(estadoEstudio.numero),
      ]);

      const vigente = historial.at(-1);

      return {
        ...fila,
        cantidadAdjuntos: adjuntos.length,
        estado: vigente?.estado ?? null,
        numeroEstado: vigente?.numero ?? null,
        condiciones,
        adjuntos,
        historial,
      };
    },

    async actualizar(input) {
      return transaction(async (tx) => {
        const [actual] = await tx
          .select({ id: estudio.id })
          .from(estudio)
          .where(and(eq(estudio.id, input.id), isNull(estudio.fechaBaja)))
          .limit(1);

        if (!actual) return undefined;

        const cambios: Partial<typeof estudio.$inferInsert> = {
          fechaActualizacion: new Date(),
        };
        if (input.descripcion !== undefined) {
          cambios.descripcion = input.descripcion;
        }
        if (input.fechaEstudio !== undefined) {
          cambios.fechaEstudio = input.fechaEstudio;
        }
        if (input.observaciones !== undefined) {
          cambios.observaciones = input.observaciones;
        }
        await tx.update(estudio).set(cambios).where(eq(estudio.id, input.id));

        if (input.idCondiciones !== undefined) {
          await tx
            .update(estudioCondicion)
            .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
            .where(
              and(
                eq(estudioCondicion.idEstudio, input.id),
                isNull(estudioCondicion.fechaBaja),
              ),
            );
          await asociarCondiciones(tx, input.id, input.idCondiciones);
        }

        const clavesEliminadas: string[] = [];
        const idsAdjuntosEliminar = input.idsAdjuntosEliminar ?? [];
        if (idsAdjuntosEliminar.length > 0) {
          const eliminadas = await tx
            .select({ clave: estudioAdjunto.clave })
            .from(estudioAdjunto)
            .where(
              and(
                eq(estudioAdjunto.idEstudio, input.id),
                inArray(estudioAdjunto.id, idsAdjuntosEliminar),
                isNull(estudioAdjunto.fechaBaja),
              ),
            );
          clavesEliminadas.push(...eliminadas.map((item) => item.clave));
          if (eliminadas.length > 0) {
            await tx
              .update(estudioAdjunto)
              .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
              .where(
                and(
                  eq(estudioAdjunto.idEstudio, input.id),
                  inArray(estudioAdjunto.id, idsAdjuntosEliminar),
                  isNull(estudioAdjunto.fechaBaja),
                ),
              );
          }
        }

        if (input.adjuntosAgregar && input.adjuntosAgregar.length > 0) {
          await tx.insert(estudioAdjunto).values(
            input.adjuntosAgregar.map((adjunto) => ({
              idEstudio: input.id,
              ...adjunto,
            })),
          );
        }

        return { id: input.id, clavesEliminadas };
      });
    },

    async darDeBaja(id) {
      return transaction(async (tx) => {
        const [actual] = await tx
          .select({ id: estudio.id })
          .from(estudio)
          .where(and(eq(estudio.id, id), isNull(estudio.fechaBaja)))
          .limit(1);

        if (!actual) return undefined;

        const adjuntos = await tx
          .select({ clave: estudioAdjunto.clave })
          .from(estudioAdjunto)
          .where(
            and(
              eq(estudioAdjunto.idEstudio, id),
              isNull(estudioAdjunto.fechaBaja),
            ),
          );

        const ahora = new Date();
        await tx
          .update(estudio)
          .set({ fechaBaja: ahora, fechaActualizacion: ahora })
          .where(eq(estudio.id, id));
        await tx
          .update(estudioAdjunto)
          .set({ fechaBaja: ahora, fechaActualizacion: ahora })
          .where(
            and(
              eq(estudioAdjunto.idEstudio, id),
              isNull(estudioAdjunto.fechaBaja),
            ),
          );
        await tx
          .update(estudioCondicion)
          .set({ fechaBaja: ahora, fechaActualizacion: ahora })
          .where(
            and(
              eq(estudioCondicion.idEstudio, id),
              isNull(estudioCondicion.fechaBaja),
            ),
          );

        return { claves: adjuntos.map((adjunto) => adjunto.clave) };
      });
    },

    async registrarEstado(input) {
      const [insertado] = await executor
        .insert(estadoEstudio)
        .values({
          idEstudio: input.idEstudio,
          idUsuario: input.idUsuario,
          estado: input.estado,
          observacion: input.observacion ?? null,
        })
        .returning({
          numero: estadoEstudio.numero,
          estado: estadoEstudio.estado,
          idUsuario: estadoEstudio.idUsuario,
          observacion: estadoEstudio.observacion,
          fecha: estadoEstudio.fechaAlta,
        });

      await executor
        .update(estudio)
        .set({ fechaActualizacion: new Date() })
        .where(eq(estudio.id, input.idEstudio));

      return insertado;
    },

    async obtenerEstadoActual(idEstudio) {
      const [actual] = await executor
        .select({
          numero: estadoEstudio.numero,
          estado: estadoEstudio.estado,
          idUsuario: estadoEstudio.idUsuario,
          observacion: estadoEstudio.observacion,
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

    async condicionesInvalidas(ids) {
      if (ids.length === 0) return [];
      const activas = await executor
        .select({ id: condicion.id })
        .from(condicion)
        .where(and(inArray(condicion.id, ids), isNull(condicion.fechaBaja)));
      const encontradas = new Set(activas.map((item) => item.id));
      return ids.filter((id) => !encontradas.has(id));
    },

    async listarCondicionesActivas() {
      return executor
        .select({
          id: condicion.id,
          nombre: condicion.nombre,
          tipo: condicion.tipo,
        })
        .from(condicion)
        .where(isNull(condicion.fechaBaja))
        .orderBy(ordenarTexto(condicion.nombre));
    },

    async obtenerAdjunto(idEstudio, idAdjunto) {
      const [adjunto] = await executor
        .select({
          id: estudioAdjunto.id,
          clave: estudioAdjunto.clave,
          nombreOriginal: estudioAdjunto.nombreOriginal,
          mime: estudioAdjunto.mime,
          tamano: estudioAdjunto.tamano,
          fechaAlta: estudioAdjunto.fechaAlta,
        })
        .from(estudioAdjunto)
        .innerJoin(estudio, eq(estudio.id, estudioAdjunto.idEstudio))
        .where(
          and(
            eq(estudioAdjunto.id, idAdjunto),
            eq(estudioAdjunto.idEstudio, idEstudio),
            isNull(estudioAdjunto.fechaBaja),
            isNull(estudio.fechaBaja),
          ),
        )
        .limit(1);

      return adjunto;
    },
  };
}
