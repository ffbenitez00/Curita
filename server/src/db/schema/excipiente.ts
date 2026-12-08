import { pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const excipiente = pgTable('excipiente', {
  id: uuid('id').primaryKey().defaultRandom(),
  nombreGenerico: varchar('nombre_generico', { length: 100 }).notNull(),
  nombreQuimico: varchar('nombre_quimico', { length: 100 }),
  descripcion: text('descripcion'),
  observaciones: text('observaciones'),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
