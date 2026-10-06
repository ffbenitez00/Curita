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

import { especialidad } from './especialidad.js';
import { hospital } from './hospital.js';
import { medico } from './medico.js';

// Sufijo `_enum` porque una tabla posee implicitamente un tipo con su propio
// nombre: un enum llamado `estado_turno` chocaria con la tabla homonima.
export const estadoTurnoEnum = pgEnum('estado_turno_enum', [
  'disponible',
  'solicitado',
  'en_espera',
  'en_atencion',
  'atendido',
  'cancelado',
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
    index('turno_medico_fecha_idx').on(table.idPersona, table.fecha),
    index('turno_especialidad_idx').on(table.idEspecialidad),
    check(
      'turno_horas_coherentes_check',
      sql`${table.horaFin} > ${table.horaInicio}`,
    ),
  ],
);
