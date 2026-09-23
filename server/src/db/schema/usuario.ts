import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { persona } from './persona.js';

export const usuario = pgTable('usuario', {
  id: uuid('id').primaryKey().defaultRandom(),
  idPersona: uuid('id_persona')
    .notNull()
    .unique()
    .references(() => persona.id, { onDelete: 'cascade' }),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
