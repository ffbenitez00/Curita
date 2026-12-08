import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import type { Executor } from '../../db.js';
import {
  condicion,
  consultorio,
  especialidad,
  estadoEstudio,
  estadoReceta,
  estadoTurno,
  estudio,
  estudioCondicion,
  farmaco,
  hospital,
  lote,
  medico,
  paciente,
  persona,
  receta,
  retiro,
  turno,
  usuario,
  visita,
} from '../../db/schema/index.js';
import { estadoEstudioEnum } from '../../db/schema/estudio.js';
import { estadoRecetaEnum } from '../../db/schema/receta.js';
import { estadoTurnoEnum } from '../../db/schema/turno.js';

export type EstadoEstudio = (typeof estadoEstudioEnum.enumValues)[number];
export type EstadoReceta = (typeof estadoRecetaEnum.enumValues)[number];
export type EstadoTurno = (typeof estadoTurnoEnum.enumValues)[number];

// `persona` se une varias veces (medico del turno/receta y autor del estado):
// alias obligatorios.
const personaMedico = alias(persona, 'persona_medico_historial');
const personaEstado = alias(persona, 'persona_estado_historial');

/** Estados del turno que habilitan ver el historial del paciente. */
export const ESTADOS_HISTORIAL = [
  'en_espera',
  'en_atencion',
  'atendido',
] as const;

export type AlcanceHistorial = 'clinico' | 'completo';

export type DatosPersonalesHistorial = {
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
  fechaAltaPaciente: Date;
};

export type HospitalHistorial = {
  id: string;
  nombre: string;
};

export type MedicoHistorial = {
  nombre: string;
  apellido: string;
  numeroMatricula: string | null;
};

export type VisitaHistorial = {
  id: string;
  fechaAlta: Date;
  numeroEstadoTurno: number;
  diagnostico: string | null;
  observacion: string | null;
};

export type TurnoHistorial = {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: EstadoTurno | null;
  hospital: HospitalHistorial;
  medico: MedicoHistorial;
  especialidadNombre: string;
  consultorioNumero: number | null;
  visitas: VisitaHistorial[];
};

export type CondicionHistorial = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
  /** Solo estudios con estado vigente `aceptado`. */
  estudios: Array<{
    id: string;
    descripcion: string;
    fechaEstudio: string | null;
  }>;
};

export type EstudioHistorial = {
  id: string;
  descripcion: string;
  fechaEstudio: string | null;
  observaciones: string | null;
  fechaAlta: Date;
  estado: EstadoEstudio | null;
  cantidadAdjuntos: number;
  hospitalNombre: string | null;
  condiciones: Array<{
    id: string;
    nombre: string;
    tipo: string | null;
  }>;
};

export type RetiroHistorial = {
  id: string;
  cantidad: number;
  fechaRetiro: string;
  fechaAlta: Date;
  observacion: string | null;
  lote: {
    id: string;
    fechaVencimiento: Date | null;
  } | null;
};

export type RecetaHistorial = {
  id: string;
  fechaAlta: Date;
  fechaVencimiento: string | null;
  dosis: string | null;
  unidades: number | null;
  unidadesRetiradas: number;
  unidadesPendientes: number | null;
  descripcion: string | null;
  estado: EstadoReceta | null;
  ultimoCambioEstado: {
    fecha: Date;
    usuarioNombre: string | null;
    usuarioApellido: string | null;
  } | null;
  hospital: HospitalHistorial;
  medico: MedicoHistorial;
  farmaco: {
    id: string;
    nombreComercial: string;
    descripcion: string | null;
    presentacion: string | null;
    cantidad: number | null;
    unidad: string | null;
  };
  retiros: RetiroHistorial[];
};

export type HistorialPaciente = {
  alcance: AlcanceHistorial;
  paciente: DatosPersonalesHistorial;
  turnos: TurnoHistorial[];
  condiciones: CondicionHistorial[];
  estudios: EstudioHistorial[];
  recetas: RecetaHistorial[];
};

export interface HistorialRepository {
  /**
   * true si el paciente tiene un turno vigente en el hospital que ya paso por
   * recepcion (`en_espera`, `en_atencion` o `atendido`).
   */
  tieneTurnoHabilitante(
    idPersona: string,
    idHospital: string,
  ): Promise<boolean>;
  /** `undefined` si la persona no existe o no tiene una ficha de paciente activa. */
  obtener(
    idPersona: string,
    alcance: AlcanceHistorial,
  ): Promise<HistorialPaciente | undefined>;
}

const ADJUNTOS_COUNT = sql<number>`(
  SELECT count(*)::int
  FROM estudio_adjunto a
  WHERE a.id_estudio = ${estudio.id}
    AND a.fecha_baja IS NULL
)`;

/**
 * Estudios aceptados: se compara el estado vigente (mayor `numero` activo) para
 * no contar un estado historico despues de una transicion.
 */
const ESTUDIO_ACEPTADO = sql`EXISTS (
  SELECT 1
  FROM estado_estudio e
  WHERE e.id_estudio = ${estudio.id}
    AND e.fecha_baja IS NULL
    AND e.estado = 'aceptado'
    AND e.numero = (
      SELECT max(e2.numero)
      FROM estado_estudio e2
      WHERE e2.id_estudio = ${estudio.id}
        AND e2.fecha_baja IS NULL
    )
)`;

export function createHistorialRepository(
  executor: Executor,
): HistorialRepository {
  async function obtenerDatosPersonales(
    idPersona: string,
  ): Promise<DatosPersonalesHistorial | undefined> {
    const [fila] = await executor
      .select({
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
        fechaAltaPaciente: paciente.fechaAlta,
      })
      .from(paciente)
      .innerJoin(persona, eq(persona.id, paciente.idPersona))
      .where(and(eq(paciente.idPersona, idPersona), isNull(paciente.fechaBaja)))
      .limit(1);

    return fila;
  }

  async function obtenerTurnos(idPersona: string): Promise<TurnoHistorial[]> {
    const filas = await executor
      .select({
        id: turno.id,
        fecha: turno.fecha,
        horaInicio: turno.horaInicio,
        horaFin: turno.horaFin,
        idHospital: hospital.id,
        hospitalNombre: hospital.nombre,
        medicoNombre: personaMedico.nombre,
        medicoApellido: personaMedico.apellido,
        numeroMatricula: medico.numeroMatricula,
        especialidadNombre: especialidad.nombre,
        consultorioNumero: consultorio.numero,
      })
      .from(turno)
      .innerJoin(hospital, eq(hospital.id, turno.idHospital))
      .innerJoin(medico, eq(medico.idPersona, turno.idPersona))
      .innerJoin(personaMedico, eq(personaMedico.id, medico.idPersona))
      .innerJoin(especialidad, eq(especialidad.id, turno.idEspecialidad))
      .leftJoin(consultorio, eq(consultorio.id, turno.idConsultorio))
      .where(
        and(
          isNull(turno.fechaBaja),
          // El turno no guarda id_paciente: el paciente aparece en el estado.
          sql`EXISTS (
            SELECT 1
            FROM estado_turno et
            WHERE et.id_turno = ${turno.id}
              AND et.id_paciente = ${idPersona}
              AND et.fecha_baja IS NULL
          )`,
        ),
      )
      .orderBy(desc(turno.fecha), desc(turno.horaInicio), desc(turno.id));

    if (filas.length === 0) return [];

    const ids = filas.map((fila) => fila.id);
    const estados = await executor
      .select({
        idTurno: estadoTurno.idTurno,
        numero: estadoTurno.numero,
        estado: estadoTurno.estado,
      })
      .from(estadoTurno)
      .where(
        and(inArray(estadoTurno.idTurno, ids), isNull(estadoTurno.fechaBaja)),
      )
      .orderBy(desc(estadoTurno.numero));

    const vigentePorTurno = new Map<string, EstadoTurno>();
    for (const estado of estados) {
      if (!vigentePorTurno.has(estado.idTurno)) {
        vigentePorTurno.set(estado.idTurno, estado.estado);
      }
    }

    return filas.map((fila) => ({
      id: fila.id,
      fecha: fila.fecha,
      horaInicio: fila.horaInicio,
      horaFin: fila.horaFin,
      estado: vigentePorTurno.get(fila.id) ?? null,
      hospital: { id: fila.idHospital, nombre: fila.hospitalNombre },
      medico: {
        nombre: fila.medicoNombre,
        apellido: fila.medicoApellido,
        numeroMatricula: fila.numeroMatricula,
      },
      especialidadNombre: fila.especialidadNombre,
      consultorioNumero: fila.consultorioNumero,
      visitas: [],
    }));
  }

  async function obtenerVisitas(
    idPersona: string,
  ): Promise<Map<string, VisitaHistorial[]>> {
    const filas = await executor
      .select({
        id: visita.id,
        idTurno: visita.idTurno,
        numeroEstadoTurno: visita.numeroEstadoTurno,
        observacion: visita.observacion,
        diagnostico: visita.diagnostico,
        fechaAlta: visita.fechaAlta,
      })
      .from(visita)
      .where(and(eq(visita.idPaciente, idPersona), isNull(visita.fechaBaja)))
      .orderBy(asc(visita.fechaAlta), asc(visita.id));

    const porTurno = new Map<string, VisitaHistorial[]>();
    for (const fila of filas) {
      const lista = porTurno.get(fila.idTurno) ?? [];
      lista.push({
        id: fila.id,
        fechaAlta: fila.fechaAlta,
        numeroEstadoTurno: fila.numeroEstadoTurno,
        diagnostico: fila.diagnostico,
        observacion: fila.observacion,
      });
      porTurno.set(fila.idTurno, lista);
    }
    return porTurno;
  }

  async function obtenerEstudios(
    idPersona: string,
    alcance: AlcanceHistorial,
  ): Promise<EstudioHistorial[]> {
    const filas = await executor
      .select({
        id: estudio.id,
        descripcion: estudio.descripcion,
        fechaEstudio: estudio.fechaEstudio,
        observaciones: estudio.observaciones,
        fechaAlta: estudio.fechaAlta,
        hospitalNombre: hospital.nombre,
        cantidadAdjuntos: ADJUNTOS_COUNT,
      })
      .from(estudio)
      .leftJoin(hospital, eq(hospital.id, estudio.idHospital))
      .where(
        and(
          eq(estudio.idPaciente, idPersona),
          isNull(estudio.fechaBaja),
          alcance === 'clinico' ? ESTUDIO_ACEPTADO : undefined,
        ),
      )
      .orderBy(desc(estudio.fechaAlta), desc(estudio.id));

    if (filas.length === 0) return [];

    const ids = filas.map((fila) => fila.id);

    const [estados, condiciones] = await Promise.all([
      executor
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
        .orderBy(desc(estadoEstudio.numero)),
      executor
        .select({
          idEstudio: estudioCondicion.idEstudio,
          id: condicion.id,
          nombre: condicion.nombre,
          tipo: condicion.tipo,
        })
        .from(estudioCondicion)
        .innerJoin(condicion, eq(condicion.id, estudioCondicion.idCondicion))
        .where(
          and(
            inArray(estudioCondicion.idEstudio, ids),
            isNull(estudioCondicion.fechaBaja),
            isNull(condicion.fechaBaja),
          ),
        )
        .orderBy(asc(condicion.nombre)),
    ]);

    const vigentePorEstudio = new Map<string, EstadoEstudio>();
    for (const estado of estados) {
      if (!vigentePorEstudio.has(estado.idEstudio)) {
        vigentePorEstudio.set(estado.idEstudio, estado.estado);
      }
    }

    const condicionesPorEstudio = new Map<
      string,
      EstudioHistorial['condiciones']
    >();
    for (const fila of condiciones) {
      const lista = condicionesPorEstudio.get(fila.idEstudio) ?? [];
      lista.push({ id: fila.id, nombre: fila.nombre, tipo: fila.tipo });
      condicionesPorEstudio.set(fila.idEstudio, lista);
    }

    return filas.map((fila) => ({
      id: fila.id,
      descripcion: fila.descripcion,
      fechaEstudio: fila.fechaEstudio,
      observaciones: fila.observaciones,
      fechaAlta: fila.fechaAlta,
      estado: vigentePorEstudio.get(fila.id) ?? null,
      cantidadAdjuntos: Number(fila.cantidadAdjuntos),
      hospitalNombre: fila.hospitalNombre,
      condiciones: condicionesPorEstudio.get(fila.id) ?? [],
    }));
  }

  async function obtenerCondiciones(
    idPersona: string,
  ): Promise<CondicionHistorial[]> {
    const filas = await executor
      .select({
        id: condicion.id,
        nombre: condicion.nombre,
        tipo: condicion.tipo,
        descripcion: condicion.descripcion,
        idEstudio: estudio.id,
        estudioDescripcion: estudio.descripcion,
        fechaEstudio: estudio.fechaEstudio,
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
          ESTUDIO_ACEPTADO,
        ),
      )
      .orderBy(asc(condicion.nombre), desc(estudio.fechaEstudio));

    const porCondicion = new Map<string, CondicionHistorial>();
    for (const fila of filas) {
      let item = porCondicion.get(fila.id);
      if (!item) {
        item = {
          id: fila.id,
          nombre: fila.nombre,
          tipo: fila.tipo,
          descripcion: fila.descripcion,
          estudios: [],
        };
        porCondicion.set(fila.id, item);
      }
      if (
        !item.estudios.some((estudioItem) => estudioItem.id === fila.idEstudio)
      ) {
        item.estudios.push({
          id: fila.idEstudio,
          descripcion: fila.estudioDescripcion,
          fechaEstudio: fila.fechaEstudio,
        });
      }
    }

    return [...porCondicion.values()];
  }

  async function obtenerRecetas(idPersona: string): Promise<RecetaHistorial[]> {
    const filas = await executor
      .select({
        id: receta.id,
        fechaAlta: receta.fechaAlta,
        fechaVencimiento: receta.fechaVencimiento,
        dosis: receta.dosis,
        unidades: receta.unidades,
        descripcion: receta.descripcion,
        idHospital: hospital.id,
        hospitalNombre: hospital.nombre,
        medicoNombre: personaMedico.nombre,
        medicoApellido: personaMedico.apellido,
        numeroMatricula: medico.numeroMatricula,
        idFarmaco: farmaco.id,
        farmacoNombre: farmaco.nombreComercial,
        farmacoDescripcion: farmaco.descripcion,
        presentacion: farmaco.presentacion,
        cantidad: farmaco.cantidad,
        unidad: farmaco.unidad,
      })
      .from(receta)
      .innerJoin(hospital, eq(hospital.id, receta.idHospital))
      .innerJoin(medico, eq(medico.idPersona, receta.idPersona))
      .innerJoin(personaMedico, eq(personaMedico.id, medico.idPersona))
      .innerJoin(farmaco, eq(farmaco.id, receta.idFarmaco))
      .where(and(eq(receta.idPaciente, idPersona), isNull(receta.fechaBaja)))
      .orderBy(desc(receta.fechaAlta), desc(receta.id));

    if (filas.length === 0) return [];

    const ids = filas.map((fila) => fila.id);

    const [estados, retiros] = await Promise.all([
      executor
        .select({
          idReceta: estadoReceta.idReceta,
          numero: estadoReceta.numero,
          estado: estadoReceta.estado,
          fecha: estadoReceta.fechaAlta,
          usuarioNombre: personaEstado.nombre,
          usuarioApellido: personaEstado.apellido,
        })
        .from(estadoReceta)
        .leftJoin(usuario, eq(usuario.id, estadoReceta.idUsuario))
        .leftJoin(personaEstado, eq(personaEstado.id, usuario.idPersona))
        .where(
          and(
            inArray(estadoReceta.idReceta, ids),
            isNull(estadoReceta.fechaBaja),
          ),
        )
        .orderBy(desc(estadoReceta.numero)),
      executor
        .select({
          id: retiro.id,
          idReceta: retiro.idReceta,
          cantidad: retiro.cantidad,
          fechaRetiro: retiro.fechaRetiro,
          fechaAlta: retiro.fechaAlta,
          observacion: retiro.observacion,
          idLote: lote.id,
          loteFechaVencimiento: lote.fechaVencimiento,
        })
        .from(retiro)
        .leftJoin(lote, eq(lote.id, retiro.idLote))
        .where(and(inArray(retiro.idReceta, ids), isNull(retiro.fechaBaja)))
        .orderBy(desc(retiro.fechaRetiro), desc(retiro.fechaAlta)),
    ]);

    const vigentePorReceta = new Map<
      string,
      NonNullable<RecetaHistorial['ultimoCambioEstado']> & {
        estado: EstadoReceta;
      }
    >();
    for (const estado of estados) {
      if (!vigentePorReceta.has(estado.idReceta)) {
        vigentePorReceta.set(estado.idReceta, {
          estado: estado.estado,
          fecha: estado.fecha,
          usuarioNombre: estado.usuarioNombre,
          usuarioApellido: estado.usuarioApellido,
        });
      }
    }

    const retirosPorReceta = new Map<string, RetiroHistorial[]>();
    for (const fila of retiros) {
      if (!fila.idReceta) continue;
      const lista = retirosPorReceta.get(fila.idReceta) ?? [];
      lista.push({
        id: fila.id,
        cantidad: fila.cantidad,
        fechaRetiro: fila.fechaRetiro,
        fechaAlta: fila.fechaAlta,
        observacion: fila.observacion,
        lote: fila.idLote
          ? {
              id: fila.idLote,
              fechaVencimiento: fila.loteFechaVencimiento,
            }
          : null,
      });
      retirosPorReceta.set(fila.idReceta, lista);
    }

    return filas.map((fila) => {
      const cambio = vigentePorReceta.get(fila.id);
      const retirosReceta = retirosPorReceta.get(fila.id) ?? [];
      const unidadesRetiradas = retirosReceta.reduce(
        (total, item) => total + item.cantidad,
        0,
      );
      const unidadesPendientes =
        fila.unidades === null
          ? null
          : Math.max(0, fila.unidades - unidadesRetiradas);

      return {
        id: fila.id,
        fechaAlta: fila.fechaAlta,
        fechaVencimiento: fila.fechaVencimiento,
        dosis: fila.dosis,
        unidades: fila.unidades,
        unidadesRetiradas,
        unidadesPendientes,
        descripcion: fila.descripcion,
        estado: cambio?.estado ?? null,
        ultimoCambioEstado: cambio
          ? {
              fecha: cambio.fecha,
              usuarioNombre: cambio.usuarioNombre,
              usuarioApellido: cambio.usuarioApellido,
            }
          : null,
        hospital: { id: fila.idHospital, nombre: fila.hospitalNombre },
        medico: {
          nombre: fila.medicoNombre,
          apellido: fila.medicoApellido,
          numeroMatricula: fila.numeroMatricula,
        },
        farmaco: {
          id: fila.idFarmaco,
          nombreComercial: fila.farmacoNombre,
          descripcion: fila.farmacoDescripcion,
          presentacion: fila.presentacion,
          cantidad: fila.cantidad,
          unidad: fila.unidad,
        },
        retiros: retirosReceta,
      };
    });
  }

  return {
    async tieneTurnoHabilitante(idPersona, idHospital) {
      const [fila] = await executor
        .select({ uno: sql`1` })
        .from(estadoTurno)
        .innerJoin(turno, eq(turno.id, estadoTurno.idTurno))
        .where(
          and(
            eq(estadoTurno.idPaciente, idPersona),
            isNull(estadoTurno.fechaBaja),
            eq(turno.idHospital, idHospital),
            isNull(turno.fechaBaja),
            inArray(estadoTurno.estado, ESTADOS_HISTORIAL),
            // El estado que cuenta es el vigente, no un estado viejo del turno.
            sql`${estadoTurno.numero} = (
              SELECT max(e2.numero)
              FROM estado_turno e2
              WHERE e2.id_turno = ${turno.id}
                AND e2.fecha_baja IS NULL
            )`,
          ),
        )
        .limit(1);

      return Boolean(fila);
    },

    async obtener(idPersona, alcance) {
      const pacienteFila = await obtenerDatosPersonales(idPersona);
      if (!pacienteFila) return undefined;

      const [turnosBase, visitasPorTurno, estudios, condiciones, recetas] =
        await Promise.all([
          obtenerTurnos(idPersona),
          obtenerVisitas(idPersona),
          obtenerEstudios(idPersona, alcance),
          obtenerCondiciones(idPersona),
          obtenerRecetas(idPersona),
        ]);

      // En la vista clinica solo interesan los turnos que efectivamente
      // tuvieron una visita. En la completa se conservan todos para mostrar
      // solicitudes y cancelaciones.
      const turnos = turnosBase
        .map((turnoItem) => ({
          ...turnoItem,
          visitas: visitasPorTurno.get(turnoItem.id) ?? [],
        }))
        .filter(
          (turnoItem) => alcance === 'completo' || turnoItem.visitas.length > 0,
        );

      return {
        alcance,
        paciente: pacienteFila,
        turnos,
        condiciones,
        estudios,
        recetas,
      };
    },
  };
}
