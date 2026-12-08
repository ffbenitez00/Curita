import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { and, desc, eq, isNull } from 'drizzle-orm';

import { db, type TransactionExecutor } from '../db.js';
import { env } from '../env.js';
import {
  condicion,
  consultorio,
  estadoEstudio,
  estadoReceta,
  estadoTurno,
  estudio,
  estudioAdjunto,
  estudioCondicion,
  especialidad,
  farmaco,
  hospital,
  medico,
  paciente,
  persona,
  receta,
  turno,
  visita,
} from './schema/index.js';
import {
  ACTIVIDAD_PACIENTES_SEED,
  TURNOS_DISPONIBLES_SEED,
  type EstudioActividadSeed,
  type RecetaActividadSeed,
} from './seeds/actividad.js';

/**
 * UUID determinístico a partir de una clave textual. Permite que el seed sea
 * idempotente sin depender de ids aleatorios: la misma visita, receta o
 * estudio recibe siempre el mismo id entre corridas.
 */
function uuidDeterministico(clave: string): string {
  const hash = createHash('sha1').update(clave).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/**
 * PDF mínimo pero válido que se usa como archivo genérico de todos los
 * estudios de la demo. Se escribe una copia por estudio para respetar la
 * unicidad de `estudio_adjunto.clave`.
 */
function crearPdfDemo(): Buffer {
  const texto =
    'BT /F1 16 Tf 40 190 Td (Informe de estudio - Demo Curita) Tj ' +
    '0 -24 Td /F1 11 Tf (Documento generico de demostracion.) Tj ' +
    '0 -18 Td /F1 10 Tf (El contenido clinico es ficticio.) Tj ET';

  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 240] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(texto, 'latin1')} >>\nstream\n${texto}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];

  for (const [indice, objeto] of objetos.entries()) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${indice + 1} 0 obj\n${objeto}\nendobj\n`;
  }

  const inicioXref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

const PDF_DEMO = crearPdfDemo();

async function asegurarVisita(
  tx: TransactionExecutor,
  input: {
    idTurno: string;
    idPaciente: string;
    diagnostico: string;
    observacion: string;
  },
): Promise<boolean> {
  const [existente] = await tx
    .select({ id: visita.id })
    .from(visita)
    .where(and(eq(visita.idTurno, input.idTurno), isNull(visita.fechaBaja)))
    .limit(1);

  if (existente) {
    return false;
  }

  const [estadoAtendido] = await tx
    .select({ numero: estadoTurno.numero })
    .from(estadoTurno)
    .where(
      and(
        eq(estadoTurno.idTurno, input.idTurno),
        eq(estadoTurno.estado, 'atendido'),
        isNull(estadoTurno.fechaBaja),
      ),
    )
    .orderBy(desc(estadoTurno.numero))
    .limit(1);

  if (!estadoAtendido) {
    return false;
  }

  await tx.insert(visita).values({
    idPaciente: input.idPaciente,
    idTurno: input.idTurno,
    numeroEstadoTurno: estadoAtendido.numero,
    diagnostico: input.diagnostico,
    observacion: input.observacion,
  });

  return true;
}

async function sembrarRecetas(
  tx: TransactionExecutor,
  input: {
    idTurno: string;
    idHospital: string;
    idPaciente: string;
    idMedico: string;
    recetas: RecetaActividadSeed[];
    idFarmacoPorNombre: Map<string, string>;
  },
): Promise<number> {
  let creadas = 0;

  for (const [indice, item] of input.recetas.entries()) {
    const idFarmaco = input.idFarmacoPorNombre.get(item.farmaco);
    if (!idFarmaco) {
      console.warn(
        `  · receta de actividad omitida: fármaco "${item.farmaco}" inexistente`,
      );
      continue;
    }

    const idReceta = uuidDeterministico(`receta:${input.idTurno}:${indice}`);
    const [creada] = await tx
      .insert(receta)
      .values({
        id: idReceta,
        idHospital: input.idHospital,
        idPaciente: input.idPaciente,
        idPersona: input.idMedico,
        idFarmaco,
        unidades: item.unidades,
        dosis: item.dosis,
        descripcion: item.descripcion,
        fechaVencimiento: item.fechaVencimiento,
      })
      .onConflictDoNothing({ target: receta.id })
      .returning({ id: receta.id });

    if (!creada) {
      continue;
    }

    await tx.insert(estadoReceta).values({
      idReceta,
      idUsuario: null,
      estado: item.estado,
    });
    creadas += 1;
  }

  return creadas;
}

async function sembrarEstudios(
  tx: TransactionExecutor,
  input: {
    idTurno: string;
    idHospital: string;
    idPaciente: string;
    estudios: EstudioActividadSeed[];
    idCondicionPorNombre: Map<string, string>;
    claves: string[];
  },
): Promise<{ estudios: number; adjuntos: number }> {
  let estudiosCreados = 0;
  let adjuntosCreados = 0;

  for (const [indice, item] of input.estudios.entries()) {
    const idEstudio = uuidDeterministico(`estudio:${input.idTurno}:${indice}`);

    const [creado] = await tx
      .insert(estudio)
      .values({
        id: idEstudio,
        idPaciente: input.idPaciente,
        idHospital: input.idHospital,
        descripcion: item.descripcion,
        fechaEstudio: item.fechaEstudio,
        observaciones: item.observaciones,
      })
      .onConflictDoNothing({ target: estudio.id })
      .returning({ id: estudio.id });

    if (creado) {
      await tx.insert(estadoEstudio).values({
        idEstudio,
        idUsuario: null,
        estado: item.estado ?? 'aceptado',
      });
      estudiosCreados += 1;
    }

    for (const nombre of item.condiciones) {
      const idCondicion = input.idCondicionPorNombre.get(nombre);
      if (!idCondicion) {
        console.warn(
          `  · condición "${nombre}" inexistente: se omite en el estudio ${idEstudio}`,
        );
        continue;
      }
      await tx
        .insert(estudioCondicion)
        .values({ idEstudio, idCondicion })
        .onConflictDoNothing();
    }

    const clave = `seed-estudio-${idEstudio}.pdf`;
    const [adjunto] = await tx
      .insert(estudioAdjunto)
      .values({
        id: uuidDeterministico(`adjunto:${idEstudio}`),
        idEstudio,
        clave,
        nombreOriginal: 'informe-estudio-demo.pdf',
        mime: 'application/pdf',
        tamano: PDF_DEMO.length,
      })
      .onConflictDoNothing({ target: estudioAdjunto.id })
      .returning({ id: estudioAdjunto.id });

    if (adjunto) {
      adjuntosCreados += 1;
    }
    input.claves.push(clave);
  }

  return { estudios: estudiosCreados, adjuntos: adjuntosCreados };
}

export type ResumenActividad = {
  turnos: number;
  visitas: number;
  recetas: number;
  estudios: number;
  adjuntos: number;
  omitidos: number;
};

/**
 * Siembra la actividad clínica de demo. Es idempotente por ids determinísticos:
 * una segunda corrida no duplica turnos, visitas, recetas ni estudios.
 */
export async function seedActividad(): Promise<ResumenActividad> {
  const [
    hospitalesDb,
    pacientesDb,
    medicosDb,
    especialidadesDb,
    consultoriosDb,
    farmacosDb,
    condicionesDb,
  ] = await Promise.all([
    db.select({ id: hospital.id, nombre: hospital.nombre }).from(hospital),
    db
      .select({
        idPersona: paciente.idPersona,
        numeroDocumento: persona.numeroDocumento,
      })
      .from(paciente)
      .innerJoin(persona, eq(persona.id, paciente.idPersona))
      .where(isNull(paciente.fechaBaja)),
    db
      .select({ idPersona: medico.idPersona, email: persona.email })
      .from(medico)
      .innerJoin(persona, eq(persona.id, medico.idPersona))
      .where(isNull(medico.fechaBaja)),
    db
      .select({ id: especialidad.id, nombre: especialidad.nombre })
      .from(especialidad)
      .where(isNull(especialidad.fechaBaja)),
    db
      .select({
        id: consultorio.id,
        idHospital: consultorio.idHospital,
        numero: consultorio.numero,
      })
      .from(consultorio)
      .where(isNull(consultorio.fechaBaja)),
    db
      .select({ id: farmaco.id, nombre: farmaco.nombreComercial })
      .from(farmaco)
      .where(isNull(farmaco.fechaBaja)),
    db
      .select({ id: condicion.id, nombre: condicion.nombre })
      .from(condicion)
      .where(isNull(condicion.fechaBaja)),
  ]);

  const idHospital = new Map(hospitalesDb.map((h) => [h.nombre, h.id]));
  const idPaciente = new Map(
    pacientesDb.map((p) => [p.numeroDocumento, p.idPersona]),
  );
  const idMedico = new Map(
    medicosDb
      .filter(
        (m): m is { idPersona: string; email: string } => m.email !== null,
      )
      .map((m) => [m.email.toLowerCase(), m.idPersona]),
  );
  const idEspecialidad = new Map(especialidadesDb.map((e) => [e.nombre, e.id]));
  const idConsultorio = new Map(
    consultoriosDb.map((c) => [`${c.idHospital}:${c.numero}`, c.id]),
  );
  const idFarmaco = new Map(farmacosDb.map((f) => [f.nombre, f.id]));
  const idCondicion = new Map(condicionesDb.map((c) => [c.nombre, c.id]));

  const resumen: ResumenActividad = {
    turnos: 0,
    visitas: 0,
    recetas: 0,
    estudios: 0,
    adjuntos: 0,
    omitidos: 0,
  };
  const clavesArchivos: string[] = [];

  for (const escenario of ACTIVIDAD_PACIENTES_SEED) {
    const hospitalId = idHospital.get(escenario.hospital);
    const pacienteId = idPaciente.get(escenario.pacienteDocumento);

    if (!hospitalId || !pacienteId) {
      resumen.omitidos += 1;
      console.warn(
        `  · actividad del DNI ${escenario.pacienteDocumento} omitida: falta hospital o paciente`,
      );
      continue;
    }

    for (const [indiceVisita, visitaSeed] of escenario.visitas.entries()) {
      const medicoId = idMedico.get(visitaSeed.medicoEmail.toLowerCase());
      const especialidadId = idEspecialidad.get(visitaSeed.especialidad);
      const consultorioId = idConsultorio.get(
        `${hospitalId}:${visitaSeed.consultorioNumero}`,
      );

      if (!medicoId || !especialidadId || !consultorioId) {
        resumen.omitidos += 1;
        console.warn(
          `  · visita ${indiceVisita} del DNI ${escenario.pacienteDocumento} omitida: falta médico, especialidad o consultorio`,
        );
        continue;
      }

      const idTurno = uuidDeterministico(
        `turno:${hospitalId}:${medicoId}:${visitaSeed.fecha}:${visitaSeed.horaInicio}:${pacienteId}`,
      );

      const resultado = await db.transaction(async (tx) => {
        let turnoCreado = 0;
        let visitaCreada = 0;

        const [turnoInsertado] = await tx
          .insert(turno)
          .values({
            id: idTurno,
            idHospital: hospitalId,
            idPersona: medicoId,
            idEspecialidad: especialidadId,
            idConsultorio: consultorioId,
            fecha: visitaSeed.fecha,
            horaInicio: visitaSeed.horaInicio,
            horaFin: visitaSeed.horaFin,
          })
          .onConflictDoNothing({ target: turno.id })
          .returning({ id: turno.id });

        if (turnoInsertado) {
          turnoCreado = 1;
          const estados = [
            'disponible',
            'solicitado',
            'en_espera',
            'en_atencion',
            'atendido',
          ] as const;

          for (const estado of estados) {
            await tx.insert(estadoTurno).values({
              idTurno,
              idUsuario: null,
              idPaciente: estado === 'disponible' ? null : pacienteId,
              estado,
            });
          }
        }

        if (
          await asegurarVisita(tx, {
            idTurno,
            idPaciente: pacienteId,
            diagnostico: visitaSeed.diagnostico,
            observacion: visitaSeed.observacion,
          })
        ) {
          visitaCreada = 1;
        }

        const recetas = await sembrarRecetas(tx, {
          idTurno,
          idHospital: hospitalId,
          idPaciente: pacienteId,
          idMedico: medicoId,
          recetas: visitaSeed.recetas,
          idFarmacoPorNombre: idFarmaco,
        });

        const estudios = await sembrarEstudios(tx, {
          idTurno,
          idHospital: hospitalId,
          idPaciente: pacienteId,
          estudios: visitaSeed.estudios,
          idCondicionPorNombre: idCondicion,
          claves: clavesArchivos,
        });

        return { turnoCreado, visitaCreada, recetas, ...estudios };
      });

      resumen.turnos += resultado.turnoCreado;
      resumen.visitas += resultado.visitaCreada;
      resumen.recetas += resultado.recetas;
      resumen.estudios += resultado.estudios;
      resumen.adjuntos += resultado.adjuntos;
    }
  }

  // Turnos futuros disponibles (y la tanda inactiva del Castro).
  for (const item of TURNOS_DISPONIBLES_SEED) {
    const hospitalId = idHospital.get(item.hospital);
    const medicoId = idMedico.get(item.medicoEmail.toLowerCase());
    const especialidadId = idEspecialidad.get(item.especialidad);
    const consultorioId = idConsultorio.get(
      `${hospitalId}:${item.consultorioNumero}`,
    );

    if (!hospitalId || !medicoId || !especialidadId || !consultorioId) {
      resumen.omitidos += 1;
      console.warn(
        `  · turno ${item.fecha} ${item.horaInicio} omitido: falta hospital, médico, especialidad o consultorio`,
      );
      continue;
    }

    const idTurno = uuidDeterministico(
      `turno-disponible:${hospitalId}:${medicoId}:${item.fecha}:${item.horaInicio}`,
    );

    const creado = await db.transaction(async (tx) => {
      const [fila] = await tx
        .insert(turno)
        .values({
          id: idTurno,
          idHospital: hospitalId,
          idPersona: medicoId,
          idEspecialidad: especialidadId,
          idConsultorio: consultorioId,
          fecha: item.fecha,
          horaInicio: item.horaInicio,
          horaFin: item.horaFin,
        })
        .onConflictDoNothing({ target: turno.id })
        .returning({ id: turno.id });

      if (!fila) {
        return false;
      }

      await tx.insert(estadoTurno).values({
        idTurno,
        idUsuario: null,
        idPaciente: null,
        estado: item.estado,
      });
      return true;
    });

    if (creado) {
      resumen.turnos += 1;
    }
  }

  // El archivo genérico se escribe una vez por estudio. Si ya existe, se
  // sobreescribe con el mismo PDF para recuperar un volumen vacío.
  if (clavesArchivos.length > 0) {
    await mkdir(env.estudiosDir, { recursive: true });
    for (const clave of new Set(clavesArchivos)) {
      await writeFile(path.join(env.estudiosDir, clave), PDF_DEMO);
    }
  }

  return resumen;
}
