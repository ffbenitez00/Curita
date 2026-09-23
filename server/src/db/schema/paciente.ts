import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { persona } from './persona.js';

export const paciente = pgTable('paciente', {
  idPersona: uuid('id_persona')
    .primaryKey()
    .references(() => persona.id, { onDelete: 'cascade' }),
  obraSocial: varchar('obra_social', { length: 100 }),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
