import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

import { persona } from './persona.js';

// Marca que la persona es profesional de la salud. Los subtipos (medico,
// enfermero, farmaceuta) cuelgan de esta tabla.
export const profesional = pgTable('profesional', {
  idPersona: uuid('id_persona')
    .primaryKey()
    .references(() => persona.id, { onDelete: 'cascade' }),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
