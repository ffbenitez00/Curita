import {
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// Catalogo de farmacos. `cantidad` es el contenido del envase (60 ml de gotas,
// 500 mg de pastillas) junto con `unidad`; el stock real vive en `lote`.
export const farmaco = pgTable('farmaco', {
  id: uuid('id').primaryKey().defaultRandom(),
  nombreComercial: text('nombre_comercial').notNull(),
  descripcion: text('descripcion'),
  presentacion: varchar('presentacion', { length: 100 }),
  cantidad: integer('cantidad'),
  unidad: varchar('unidad', { length: 20 }),
  laboratorio: text('laboratorio'),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
