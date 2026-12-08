import { and, asc, count, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  condicion,
  estudio,
  estudioCondicion,
  paciente,
  persona,
  usuario,
} from '../../db/schema/index.js';
import { ordenar, ordenarTexto, type DireccionOrden } from '../../lib/orden.js';

export type CreatePacienteInput = {
  personaId: string;
  obraSocial?: string | null;
};

/** Fila de listado: datos de persona + obra social, pacientes activos. */
export type PacienteListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
  obraSocial: string | null;
};

/** Ficha del paciente (mismo shape que el listado). */
export type PacienteFicha = PacienteListado;

export type ListarPacientesInput = {
  search?: string;
  obraSocial?: string;
  /**
   * Pacientes del hospital derivados de sus turnos (D3): sólo figuran los que
   * tienen un `estado_turno` con `id_paciente` en un turno del hospital.
   */
  hospitalId?: string;
  orden?: string;
  direccion?: DireccionOrden;
  limit: number;
  offset: number;
};

export type ActualizarPacienteInput = {
  persona: {
    nombre?: string;
    apellido?: string;
    sexo?: 'Masculino' | 'Femenino' | 'Otro';
    fechaNacimiento?: string | null;
    telefono?: string | null;
    email?: string | null;
    domicilio?: string | null;
  };
  obraSocial?: string | null;
};

export type CrearPacientePersonaInput = {
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento?: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono?: string | null;
  email?: string | null;
  domicilio?: string | null;
  obraSocial?: string | null;
};

/** Condicion derivada de un estudio aceptado (motor de condiciones). */
export type CondicionPaciente = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
};

export interface PacienteRepository {
  crear(input: CreatePacienteInput): Promise<{ personaId: string }>;
  buscarPorUsuario(
    idUsuario: string,
  ): Promise<{ idPersona: string } | undefined>;
  listar(
    input: ListarPacientesInput,
  ): Promise<{ filas: PacienteListado[]; total: number }>;
  obtenerPorId(idPersona: string): Promise<PacienteFicha | undefined>;
  /**
   * Asegura la ficha activa de una persona: la crea si no existe y reactiva
   * una ficha dada de baja. Es idempotente y preserva la obra social.
   */
  asegurarActivo(idPersona: string): Promise<{ personaId: string }>;
  /**
   * Actualiza los datos de la persona (menos el documento) y la obra social.
   * Devuelve la ficha ya actualizada, o `undefined` si el paciente no existe.
   */
  actualizar(
    idPersona: string,
    input: ActualizarPacienteInput,
  ): Promise<PacienteFicha | undefined>;
  /**
   * Condiciones del paciente respaldadas por un estudio aceptado. Solo cuentan
   * las asignaciones activas de estudios activos: un estudio rechazado no
   * materializa ninguna condicion.
   */
  listarCondiciones(idPersona: string): Promise<CondicionPaciente[]>;
  crearPersonaYPaciente(
    input: CrearPacientePersonaInput,
  ): Promise<{ idPersona: string }>;
}

function condicionesListado(input: ListarPacientesInput): SQL | undefined {
  const condiciones: SQL[] = [isNull(paciente.fechaBaja)];
  if (input.search) {
    const termino = `%${input.search}%`;
    condiciones.push(
      or(
        ilike(persona.apellido, termino),
        ilike(persona.nombre, termino),
        sql`${persona.numeroDocumento}::text ilike ${termino}`,
      )!,
    );
  }
  if (input.obraSocial) {
    condiciones.push(eq(paciente.obraSocial, input.obraSocial));
  }
  if (input.hospitalId) {
    // Derivacion por turnos (D3): el paciente pertenece al hospital si alguno
    // de sus turnos lo tiene asignado. `estado_turno` es la unica tabla que
    // guarda `id_paciente`.
    condiciones.push(
      sql`EXISTS (
        SELECT 1
        FROM estado_turno et
        INNER JOIN turno t ON t.id = et.id_turno
        WHERE et.id_paciente = ${paciente.idPersona}
          AND et.fecha_baja IS NULL
          AND t.id_hospital = ${input.hospitalId}
      )`,
    );
  }
  return and(...condiciones);
}

const columnasListado = {
  idPersona: persona.id,
  nombre: persona.nombre,
  apellido: persona.apellido,
  numeroDocumento: persona.numeroDocumento,
  fechaNacimiento: persona.fechaNacimiento,
  sexo: persona.sexo,
  telefono: persona.telefono,
  email: persona.email,
  domicilio: persona.domicilio,
  obraSocial: paciente.obraSocial,
};

/** Contacto ordenable: email y teléfono juntos; vacío = sin valor (va al final). */
const CONTACTO_ORDEN = sql`nullif(
  trim(
    coalesce(${persona.email}, '') || ' ' || coalesce(${persona.telefono}, '')
  ),
  ''
)`;

function ordenListadoPaciente(
  orden: string,
  direccion: DireccionOrden | undefined,
): SQL[] {
  const desempate = ordenar(persona.id, 'asc');

  switch (orden) {
    case 'documento':
      return [ordenar(persona.numeroDocumento, direccion), desempate];
    case 'obraSocial':
      return [ordenarTexto(paciente.obraSocial, direccion), desempate];
    case 'contacto':
      return [ordenarTexto(CONTACTO_ORDEN, direccion), desempate];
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

export function createPacienteRepository(
  executor: Executor,
): PacienteRepository {
  async function obtenerPorId(
    idPersona: string,
  ): Promise<PacienteFicha | undefined> {
    const [row] = await executor
      .select(columnasListado)
      .from(paciente)
      .innerJoin(persona, eq(persona.id, paciente.idPersona))
      .where(and(eq(paciente.idPersona, idPersona), isNull(paciente.fechaBaja)))
      .limit(1);
    return row;
  }

  return {
    async crear({ personaId, obraSocial = null }) {
      const [row] = await executor
        .insert(paciente)
        .values({ idPersona: personaId, obraSocial })
        .returning({ personaId: paciente.idPersona });
      return row;
    },

    async asegurarActivo(idPersona) {
      const [row] = await executor
        .insert(paciente)
        .values({ idPersona })
        .onConflictDoUpdate({
          target: paciente.idPersona,
          // Si la ficha estaba dada de baja, la asignación de PACIENTE la
          // vuelve a habilitar sin tocar sus datos clínicos.
          set: { fechaBaja: null, fechaActualizacion: new Date() },
        })
        .returning({ personaId: paciente.idPersona });
      return row;
    },

    async buscarPorUsuario(idUsuario) {
      // `paciente` no tiene id de usuario: se llega por el join con `usuario`
      // para resolver la ficha de un usuario desde su id.
      const [row] = await executor
        .select({ idPersona: paciente.idPersona })
        .from(paciente)
        .innerJoin(usuario, eq(usuario.idPersona, paciente.idPersona))
        .where(and(eq(usuario.id, idUsuario), isNull(paciente.fechaBaja)));
      return row;
    },

    async listar(input) {
      const condiciones = condicionesListado(input);
      const desde = executor
        .select(columnasListado)
        .from(paciente)
        .innerJoin(persona, eq(persona.id, paciente.idPersona))
        .where(condiciones);

      const ordenamientos = input.orden
        ? ordenListadoPaciente(input.orden, input.direccion)
        : [
            ordenarTexto(persona.apellido, 'asc'),
            ordenarTexto(persona.nombre, 'asc'),
            asc(persona.id),
          ];

      const [filas, totales] = await Promise.all([
        desde
          .orderBy(...ordenamientos)
          .limit(input.limit)
          .offset(input.offset),
        executor
          .select({ total: count() })
          .from(paciente)
          .innerJoin(persona, eq(persona.id, paciente.idPersona))
          .where(condiciones),
      ]);

      return { filas, total: totales[0]?.total ?? 0 };
    },

    obtenerPorId,

    async actualizar(idPersona, input) {
      if (input.obraSocial !== undefined) {
        await executor
          .update(paciente)
          .set({ obraSocial: input.obraSocial, fechaActualizacion: new Date() })
          .where(eq(paciente.idPersona, idPersona));
      }

      // El documento no viaja en `input.persona`, asi que la persona sigue
      // siendo la misma fila: solo cambian los datos editables.
      await executor
        .update(persona)
        .set({ ...input.persona, fechaActualizacion: new Date() })
        .where(eq(persona.id, idPersona));

      return obtenerPorId(idPersona);
    },

    async listarCondiciones(idPersona) {
      return executor
        .selectDistinct({
          id: condicion.id,
          nombre: condicion.nombre,
          tipo: condicion.tipo,
          descripcion: condicion.descripcion,
        })
        .from(estudioCondicion)
        .innerJoin(estudio, eq(estudio.id, estudioCondicion.idEstudio))
        .innerJoin(condicion, eq(condicion.id, estudioCondicion.idCondicion))
        .where(
          and(
            eq(estudio.idPaciente, idPersona),
            isNull(estudio.fechaBaja),
            isNull(estudioCondicion.fechaBaja),
            isNull(condicion.fechaBaja),
            // Solo estudios aceptados: rechazado o en revision no materializan
            // la condicion. Como `aceptado` es terminal, alcanza con el EXISTS.
            sql`EXISTS (
              SELECT 1
              FROM estado_estudio e
              WHERE e.id_estudio = ${estudio.id}
                AND e.fecha_baja IS NULL
                AND e.estado = 'aceptado'
            )`,
          ),
        )
        .orderBy(asc(condicion.nombre));
    },

    // Alta de paciente = persona + fila de paciente en la misma transaccion.
    // Inserta la persona directo (y no via `persona.crear`) porque ahi el
    // email es obligatorio y acá es opcional: un `''` chocaría con el índice
    // unico `persona_email_lower_idx` entre pacientes sin email.
    async crearPersonaYPaciente(input) {
      const [personaFila] = await executor
        .insert(persona)
        .values({
          nombre: input.nombre,
          apellido: input.apellido,
          numeroDocumento: input.numeroDocumento,
          fechaNacimiento: input.fechaNacimiento ?? null,
          sexo: input.sexo,
          telefono: input.telefono ?? null,
          email: input.email ?? null,
          domicilio: input.domicilio ?? null,
        })
        .returning({ id: persona.id });

      await executor.insert(paciente).values({
        idPersona: personaFila.id,
        obraSocial: input.obraSocial ?? null,
      });

      return { idPersona: personaFila.id };
    },
  };
}
