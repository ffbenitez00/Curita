import { pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const principioActivo = pgTable('principio_activo', {
  id: uuid('id').primaryKey().defaultRandom(),
  codigoAtc: varchar('codigo_atc', { length: 20 }),
  nombreGenerico: varchar('nombre_generico', { length: 100 }).notNull(),
  nombreQuimico: varchar('nombre_quimico', { length: 100 }),
  descripcion: text('descripcion'),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
