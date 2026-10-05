import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const condicion = pgTable(
  'condicion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    tipo: varchar('tipo', { length: 100 }),
    descripcion: text('descripcion'),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Unicidad solo entre condiciones activas: una liberada por una baja logica
    // puede volver a crearse.
    uniqueIndex('condicion_nombre_activo_idx')
      .on(table.nombre)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
