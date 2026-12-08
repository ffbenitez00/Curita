import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  pgEnum,
  pgTable,
  time,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { consultorio } from './consultorio.js';
import { especialidad } from './especialidad.js';
import { hospital } from './hospital.js';
import { medico } from './medico.js';

// Sufijo `_enum` porque una tabla posee implicitamente un tipo con su propio
// nombre: un enum llamado `estado_turno` chocaria con la tabla homonima.
export const estadoTurnoEnum = pgEnum('estado_turno_enum', [
  // `inactivo` es el estado previo a la publicación: el turno existe y se
  // puede gestionar, pero no lo ven ni lo pueden solicitar los pacientes.
  'inactivo',
  'disponible',
  'solicitado',
  'en_espera',
  'en_atencion',
  'atendido',
  'cancelado',
  // `ausente` cierra un turno `solicitado` que superó la tolerancia de llegada
  // sin que el paciente se presentara. Es distinto de `cancelado`: permite
  // medir ausentismo sin perder la cancelación explícita.
  'ausente',
]);

export const turno = pgTable(
  'turno',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    // Referencia medico.id_persona; el nombre de columna sigue la FK.
    idPersona: uuid('id_persona')
      .notNull()
      .references(() => medico.idPersona, { onDelete: 'cascade' }),
    idEspecialidad: uuid('id_especialidad')
      .notNull()
      .references(() => especialidad.id, { onDelete: 'restrict' }),
    // Consultorio asignado al turno. Nullable: un turno puede programarse sin
    // consultorio y asignarse despues, y borrar el consultorio no invalida el
    // turno (queda sin asignar).
    idConsultorio: uuid('id_consultorio').references(() => consultorio.id, {
      onDelete: 'set null',
    }),
    fecha: date('fecha').notNull(),
    // Horas del dia, no instantes: se combinan con `fecha`.
    horaInicio: time('hora_inicio').notNull(),
    horaFin: time('hora_fin').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('turno_hospital_fecha_idx').on(table.idHospital, table.fecha),
    // La deteccion de solapamiento por consultorio filtra por hospital,
    // consultorio y fecha.
    index('turno_hospital_consultorio_fecha_idx').on(
      table.idHospital,
      table.idConsultorio,
      table.fecha,
    ),
    index('turno_medico_fecha_idx').on(table.idPersona, table.fecha),
    index('turno_especialidad_idx').on(table.idEspecialidad),
    check(
      'turno_horas_coherentes_check',
      sql`${table.horaFin} > ${table.horaInicio}`,
    ),
  ],
);
