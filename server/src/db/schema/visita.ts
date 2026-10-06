import {
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { estadoTurno } from './estado_turno.js';
import { paciente } from './paciente.js';

export const visita = pgTable(
  'visita',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idPaciente: uuid('id_paciente')
      .notNull()
      .references(() => paciente.idPersona, { onDelete: 'cascade' }),
    idTurno: uuid('id_turno').notNull(),
    numeroEstadoTurno: integer('numero_estado_turno').notNull(),
    observacion: text('observacion'),
    diagnostico: varchar('diagnostico', { length: 255 }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // El orden de columnas debe coincidir con la PK de estado_turno
    // (id_turno, numero); Postgres exige un indice unico compatible.
    foreignKey({
      columns: [table.idTurno, table.numeroEstadoTurno],
      foreignColumns: [estadoTurno.idTurno, estadoTurno.numero],
      name: 'visita_estado_turno_fk',
    }).onDelete('cascade'),
    index('visita_paciente_idx').on(table.idPaciente),
  ],
);
