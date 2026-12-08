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
import { ordenar, ordenarTexto, type DireccionOrden } from '../../lib/orden.js';

export const SUBTIPOS_PROFESIONAL = [
  'medico',
  'enfermero',
  'farmaceuta',
] as const;

export type SubtipoProfesional = (typeof SUBTIPOS_PROFESIONAL)[number];

export type ListarProfesionalInput = {
  idEspecialidad?: string;
  /** Acota el directorio a profesionales con rol asistencial en ese hospital. */
  idHospital?: string;
  soloActivos: boolean;
  orden?: string;
  direccion?: DireccionOrden;
  limit: number;
  offset: number;
};

export type ProfesionalListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  /** Subtipo en el que esta registrado, o null si es profesional sin subtipo. */
  tipo: SubtipoProfesional | null;
  especialidadIds: string[];
};

/** Matrícula activa ya existente en la BD, sin inventar datos nuevos. */
export type MatriculaProfesional = {
  subtipo: SubtipoProfesional;
  numeroMatricula: string;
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

/** Resultado de la baja lógica de una especialidad. */
export type EstadoBajaEspecialidad =
  'dada_de_baja' | 'ya_inactiva' | 'no_encontrada';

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
  quitarEspecialidad(input: {
    idPersona: string;
    idEspecialidad: string;
  }): Promise<EstadoBajaEspecialidad>;
  listarEspecialidades(): Promise<{ id: string; nombre: string }[]>;
  crearEspecialidad(input: CrearEspecialidadInput): Promise<{ id: string }>;
  yaEsProfesional(idPersona: string): Promise<boolean>;
  /** `true` si la persona ya tiene registrado ese subtipo (médico/enfermero/farmacéuta). */
  tieneSubtipo(
    subtipo: SubtipoProfesional,
    idPersona: string,
  ): Promise<boolean>;
  /** Matrículas activas de los subtipos que ya tiene la persona. */
  listarMatriculas(idPersona: string): Promise<MatriculaProfesional[]>;
}

/** Orden del subtipo: medico, enfermero, farmaceuta y, al final, sin subtipo. */
const ORDEN_SUBTIPO = sql`case
  when ${medico.idPersona} is not null then 1
  when ${enfermero.idPersona} is not null then 2
  when ${farmaceuta.idPersona} is not null then 3
  else 4
end`;

/** Especialidades activas del profesional como texto ordenable. */
const ESPECIALIDADES_ORDEN = sql`(
  SELECT string_agg(e.nombre, ', ' ORDER BY e.nombre)
  FROM medico_especialidad me
  INNER JOIN especialidad e ON e.id = me.id_especialidad
  WHERE me.id_persona = ${profesional.idPersona}
    AND me.fecha_baja IS NULL
    AND e.fecha_baja IS NULL
)`;

function ordenListadoProfesional(
  orden: string,
  direccion: DireccionOrden | undefined,
): SQL[] {
  const desempate = ordenar(profesional.idPersona, 'asc');

  switch (orden) {
    case 'tipo':
      return [ordenar(ORDEN_SUBTIPO, direccion), desempate];
    case 'especialidades':
      return [ordenarTexto(ESPECIALIDADES_ORDEN, direccion), desempate];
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

  if (filtro.idHospital) {
    // El perfil asistencial no tiene hospital: el vínculo es la asignación de
    // rol profesional en `usuario_rol`. Un médico sin cuenta no aparece en el
    // directorio de un hospital hasta que se le asigna el rol.
    condiciones.push(
      sql`EXISTS (
        SELECT 1
        FROM usuario_rol ur
        INNER JOIN rol r ON r.id = ur.id_rol
        INNER JOIN usuario u ON u.id = ur.id_usuario
        WHERE u.id_persona = ${profesional.idPersona}
          AND ur.id_hospital = ${filtro.idHospital}
          AND ur.fecha_baja IS NULL
          AND r.fecha_baja IS NULL
          AND r.nombre IN ('MEDICO', 'ENFERMERO', 'FARMACEUTA')
      )`,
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

/** Baja lógica de la pareja (medico, especialidad), idempotente. */
async function quitarEspecialidad(
  executor: Executor,
  idPersona: string,
  idEspecialidad: string,
): Promise<EstadoBajaEspecialidad> {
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

  if (!existente) return 'no_encontrada';
  if (existente.fechaBaja) return 'ya_inactiva';

  await executor
    .update(medicoEspecialidad)
    .set({ fechaBaja: new Date(), fechaActualizacion: new Date() })
    .where(eq(medicoEspecialidad.id, existente.id));
  return 'dada_de_baja';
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
): ProfesionalRepository {
  return {
    async listar({
      idEspecialidad,
      idHospital,
      soloActivos,
      orden,
      direccion,
      limit,
      offset,
    }) {
      const condiciones = condicionesListado(executor, {
        idEspecialidad,
        idHospital,
        soloActivos,
        limit,
        offset,
      });

      const ordenamientos = orden
        ? ordenListadoProfesional(orden, direccion)
        : [
            ordenarTexto(persona.apellido, 'asc'),
            ordenarTexto(persona.nombre, 'asc'),
            asc(profesional.idPersona),
          ];

      const [filas, [{ total }]] = await Promise.all([
        executor
          .select({
            idPersona: profesional.idPersona,
            nombre: persona.nombre,
            apellido: persona.apellido,
            numeroDocumento: persona.numeroDocumento,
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
          .orderBy(...ordenamientos)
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
          numeroDocumento: fila.numeroDocumento,
          tipo: tipoDe(fila),
          especialidadIds: porPersona.get(fila.idPersona) ?? [],
        })),
        total,
      };
    },

    /**
     * Corre sobre `executor`, sin abrir transacion propia: el que llama decide
     * la unidad de trabajo. Así el alta de un usuario puede registrar el
     * subtipo dentro de la misma transaccion que crea la `persona`; con una
     * transaccion propia el insert tomaba otra conexion y no encontraba la
     * `persona` todavia sin commitear (violacion de FK).
     */
    async registrarSubtipo(subtipo, input) {
      const { idPersona, numeroMatricula, idEspecialidades = [] } = input;

      // El orden importa: `medico` / `enfermero` / `farmaceuta` referencian a
      // `profesional`, asi que la fila tiene que existir antes.
      if (!(await esProfesional(executor, idPersona))) {
        await executor
          .insert(profesional)
          .values({ idPersona })
          .onConflictDoNothing();
      }

      await insertarSubtipo(executor, subtipo, idPersona, numeroMatricula);

      // `medico_especialidad.id_persona` referencia a `medico`, asi que para
      // enfermeros y farmaceutas no hay donde guardar la especialidad. El
      // servicio rechaza el request con 400 antes de llegar aca; esta guarda
      // evita la violacion de FK si alguien usa el repositorio directo.
      if (subtipo === 'medico') {
        for (const idEspecialidad of idEspecialidades) {
          await asignarEspecialidad(executor, idPersona, idEspecialidad);
        }
      }

      return { idPersona };
    },

    async asignarEspecialidad({ idPersona, idEspecialidad }) {
      return asignarEspecialidad(executor, idPersona, idEspecialidad);
    },

    async quitarEspecialidad({ idPersona, idEspecialidad }) {
      return quitarEspecialidad(executor, idPersona, idEspecialidad);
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

    async tieneSubtipo(subtipo, idPersona) {
      if (subtipo === 'medico') {
        const [fila] = await executor
          .select({ uno: sql`1` })
          .from(medico)
          .where(and(eq(medico.idPersona, idPersona), isNull(medico.fechaBaja)))
          .limit(1);
        return Boolean(fila);
      }
      if (subtipo === 'enfermero') {
        const [fila] = await executor
          .select({ uno: sql`1` })
          .from(enfermero)
          .where(
            and(
              eq(enfermero.idPersona, idPersona),
              isNull(enfermero.fechaBaja),
            ),
          )
          .limit(1);
        return Boolean(fila);
      }
      const [fila] = await executor
        .select({ uno: sql`1` })
        .from(farmaceuta)
        .where(
          and(
            eq(farmaceuta.idPersona, idPersona),
            isNull(farmaceuta.fechaBaja),
          ),
        )
        .limit(1);
      return Boolean(fila);
    },

    async listarMatriculas(idPersona) {
      const [fila] = await executor
        .select({
          medico: medico.numeroMatricula,
          enfermero: enfermero.numeroMatricula,
          farmaceuta: farmaceuta.numeroMatricula,
        })
        .from(profesional)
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
        .where(eq(profesional.idPersona, idPersona))
        .limit(1);
      if (!fila) return [];

      const matriculas: MatriculaProfesional[] = [];
      if (fila.medico) {
        matriculas.push({ subtipo: 'medico', numeroMatricula: fila.medico });
      }
      if (fila.enfermero) {
        matriculas.push({
          subtipo: 'enfermero',
          numeroMatricula: fila.enfermero,
        });
      }
      if (fila.farmaceuta) {
        matriculas.push({
          subtipo: 'farmaceuta',
          numeroMatricula: fila.farmaceuta,
        });
      }
      return matriculas;
    },
  };
}
