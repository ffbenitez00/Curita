import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  enfermero,
  especialidad,
  farmaceuta,
  medico,
  medicoEspecialidad,
  persona,
  profesional,
} from '../../db/schema/index.js';

/**
 * Ejecuta una unidad de trabajo dentro de una transaccion. Lo inyecta
 * `profesional.dependencies.ts` para que el repositorio no abra conexiones por
 * su cuenta.
 *
 * Distinto del `TransactionRunner` de `auth.service`, que recibe un contexto de
 * repositorios ya construidos y no un executor crudo.
 */
export type TransactionRunner = <T>(
  fn: (tx: Executor) => Promise<T>,
) => Promise<T>;

export const SUBTIPOS_PROFESIONAL = [
  'medico',
  'enfermero',
  'farmaceuta',
] as const;

export type SubtipoProfesional = (typeof SUBTIPOS_PROFESIONAL)[number];

export type ListarProfesionalInput = {
  idEspecialidad?: string;
  soloActivos: boolean;
  limit: number;
  offset: number;
};

export type ProfesionalListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  /** Subtipo en el que esta registrado, o null si es profesional sin subtipo. */
  tipo: SubtipoProfesional | null;
  especialidadIds: string[];
};

export type RegistrarProfesionalInput = {
  idPersona: string;
  numeroMatricula: string;
  idEspecialidades?: string[];
};

export type CrearEspecialidadInput = {
  nombre: string;
  descripcion?: string | null;
};

/**
 * Resultado del upsert logico sobre `medico_especialidad`. `ya_asignada` cubre
 * el caso idempotente: la pareja ya estaba activa y no hay nada que cambiar.
 */
export type EstadoAsignacion = 'insertada' | 'reactivada' | 'ya_asignada';

export interface ProfesionalRepository {
  listar(
    input: ListarProfesionalInput,
  ): Promise<{ filas: ProfesionalListado[]; total: number }>;
  registrarSubtipo(
    subtipo: SubtipoProfesional,
    input: RegistrarProfesionalInput,
  ): Promise<{ idPersona: string }>;
  asignarEspecialidad(input: {
    idPersona: string;
    idEspecialidad: string;
  }): Promise<EstadoAsignacion>;
  listarEspecialidades(): Promise<{ id: string; nombre: string }[]>;
  crearEspecialidad(input: CrearEspecialidadInput): Promise<{ id: string }>;
  yaEsProfesional(idPersona: string): Promise<boolean>;
}

async function esProfesional(
  executor: Executor,
  idPersona: string,
): Promise<boolean> {
  const filas = await executor
    .select({ uno: sql`1` })
    .from(profesional)
    .where(
      and(eq(profesional.idPersona, idPersona), isNull(profesional.fechaBaja)),
    )
    .limit(1);
  return filas.length > 0;
}

/**
 * `medico_especialidad.id_persona` referencia a `medico`, asi que el
 * `professional.especialidadIds` solo tiene sentido para medicos. El filtro por
 * especialidad usa un subquery en vez de un join para no multiplicar filas de
 * `profesional` cuando un medico tiene varias especialidades.
 */
function condicionesListado(
  executor: Executor,
  filtro: ListarProfesionalInput,
): SQL | undefined {
  const condiciones: SQL[] = [];

  if (filtro.soloActivos) {
    // `persona` no tiene `fecha_baja` (baja logica), asi que el filtro de
    // activos depende solo de `profesional`.
    condiciones.push(isNull(profesional.fechaBaja));
  }

  if (filtro.idEspecialidad) {
    condiciones.push(
      inArray(
        profesional.idPersona,
        executor
          .select({ idPersona: medicoEspecialidad.idPersona })
          .from(medicoEspecialidad)
          .where(
            and(
              eq(medicoEspecialidad.idEspecialidad, filtro.idEspecialidad),
              isNull(medicoEspecialidad.fechaBaja),
            ),
          ),
      ),
    );
  }

  return condiciones.length > 0 ? and(...condiciones) : undefined;
}

/**
 * Upsert logico de la pareja (medico, especialidad): reactiva la fila si estaba
 * dada de baja, inserta si no existe y no toca nada si ya estaba activa.
 */
async function asignarEspecialidad(
  executor: Executor,
  idPersona: string,
  idEspecialidad: string,
): Promise<EstadoAsignacion> {
  const [existente] = await executor
    .select({
      id: medicoEspecialidad.id,
      fechaBaja: medicoEspecialidad.fechaBaja,
    })
    .from(medicoEspecialidad)
    .where(
      and(
        eq(medicoEspecialidad.idPersona, idPersona),
        eq(medicoEspecialidad.idEspecialidad, idEspecialidad),
      ),
    )
    .limit(1);

  if (!existente) {
    await executor
      .insert(medicoEspecialidad)
      .values({ idPersona, idEspecialidad });
    return 'insertada';
  }

  if (existente.fechaBaja) {
    await executor
      .update(medicoEspecialidad)
      .set({ fechaBaja: null, fechaActualizacion: new Date() })
      .where(eq(medicoEspecialidad.id, existente.id));
    return 'reactivada';
  }

  return 'ya_asignada';
}

// Un branch por subtipo: las tres tablas tienen la misma forma pero son tipos
// distintos, y un `insert` sobre la union no compila.
async function insertarSubtipo(
  executor: Executor,
  subtipo: SubtipoProfesional,
  idPersona: string,
  numeroMatricula: string,
): Promise<void> {
  const valores = { idPersona, numeroMatricula };

  if (subtipo === 'medico') {
    await executor.insert(medico).values(valores);
    return;
  }
  if (subtipo === 'enfermero') {
    await executor.insert(enfermero).values(valores);
    return;
  }
  await executor.insert(farmaceuta).values(valores);
}

/**
 * El schema permite que una persona sea profesional en mas de un subtipo (cada
 * tabla tiene su propia PK sobre `id_persona`), pero la API expone un solo
 * `tipo`. Ante la ambiguedad gana el primer subtipo en orden de precedencia.
 */
function tipoDe(fila: {
  comoMedico: string | null;
  comoEnfermero: string | null;
  comoFarmaceuta: string | null;
}): SubtipoProfesional | null {
  if (fila.comoMedico) {
    return 'medico';
  }
  if (fila.comoEnfermero) {
    return 'enfermero';
  }
  if (fila.comoFarmaceuta) {
    return 'farmaceuta';
  }
  return null;
}

export function createProfesionalRepository(
  executor: Executor,
  transaction: TransactionRunner,
): ProfesionalRepository {
  return {
    async listar({ idEspecialidad, soloActivos, limit, offset }) {
      const condiciones = condicionesListado(executor, {
        idEspecialidad,
        soloActivos,
        limit,
        offset,
      });

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            idPersona: profesional.idPersona,
            nombre: persona.nombre,
            apellido: persona.apellido,
            comoMedico: medico.idPersona,
            comoEnfermero: enfermero.idPersona,
            comoFarmaceuta: farmaceuta.idPersona,
          })
          .from(profesional)
          .innerJoin(persona, eq(persona.id, profesional.idPersona))
          // Cada subtipo tiene PK sobre `id_persona`, asi que los leftJoin no
          // multiplican filas. Solo cuentan los subtipos activos: una fila dada
          // de baja deja de definir el tipo del profesional.
          .leftJoin(
            medico,
            and(
              eq(medico.idPersona, profesional.idPersona),
              isNull(medico.fechaBaja),
            ),
          )
          .leftJoin(
            enfermero,
            and(
              eq(enfermero.idPersona, profesional.idPersona),
              isNull(enfermero.fechaBaja),
            ),
          )
          .leftJoin(
            farmaceuta,
            and(
              eq(farmaceuta.idPersona, profesional.idPersona),
              isNull(farmaceuta.fechaBaja),
            ),
          )
          .where(condiciones)
          .orderBy(asc(persona.apellido), asc(persona.nombre))
          .limit(limit)
          .offset(offset),
        executor
          .select({ total: count() })
          .from(profesional)
          .innerJoin(persona, eq(persona.id, profesional.idPersona))
          .where(condiciones),
      ]);

      const ids = filas.map((fila) => fila.idPersona);
      const asignaciones = ids.length
        ? await executor
            .select({
              idPersona: medicoEspecialidad.idPersona,
              idEspecialidad: medicoEspecialidad.idEspecialidad,
            })
            .from(medicoEspecialidad)
            .where(
              and(
                inArray(medicoEspecialidad.idPersona, ids),
                isNull(medicoEspecialidad.fechaBaja),
              ),
            )
        : [];

      const porPersona = new Map<string, string[]>();
      for (const asignacion of asignaciones) {
        const actuales = porPersona.get(asignacion.idPersona);
        if (actuales) {
          actuales.push(asignacion.idEspecialidad);
        } else {
          porPersona.set(asignacion.idPersona, [asignacion.idEspecialidad]);
        }
      }

      return {
        filas: filas.map((fila) => ({
          idPersona: fila.idPersona,
          nombre: fila.nombre,
          apellido: fila.apellido,
          tipo: tipoDe(fila),
          especialidadIds: porPersona.get(fila.idPersona) ?? [],
        })),
        total,
      };
    },

    async registrarSubtipo(subtipo, input) {
      const { idPersona, numeroMatricula, idEspecialidades = [] } = input;

      return transaction(async (tx) => {
        // El orden importa: `medico` / `enfermero` / `farmaceuta` referencian a
        // `profesional`, asi que la fila tiene que existir antes.
        if (!(await esProfesional(tx, idPersona))) {
          await tx
            .insert(profesional)
            .values({ idPersona })
            .onConflictDoNothing();
        }

        await insertarSubtipo(tx, subtipo, idPersona, numeroMatricula);

        // `medico_especialidad.id_persona` referencia a `medico`, asi que para
        // enfermeros y farmaceutas no hay donde guardar la especialidad. El
        // servicio rechaza el request con 400 antes de llegar aca; esta guarda
        // evita la violacion de FK si alguien usa el repositorio directo.
        if (subtipo === 'medico') {
          for (const idEspecialidad of idEspecialidades) {
            await asignarEspecialidad(tx, idPersona, idEspecialidad);
          }
        }

        return { idPersona };
      });
    },

    async asignarEspecialidad({ idPersona, idEspecialidad }) {
      return asignarEspecialidad(executor, idPersona, idEspecialidad);
    },

    async listarEspecialidades() {
      return executor
        .select({ id: especialidad.id, nombre: especialidad.nombre })
        .from(especialidad)
        .where(isNull(especialidad.fechaBaja))
        .orderBy(asc(especialidad.nombre));
    },

    async crearEspecialidad({ nombre, descripcion = null }) {
      const [row] = await executor
        .insert(especialidad)
        .values({ nombre, descripcion })
        .returning({ id: especialidad.id });
      return row;
    },

    yaEsProfesional(idPersona) {
      return esProfesional(executor, idPersona);
    },
  };
}
