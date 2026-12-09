import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// Catalogo de farmacos. `cantidad` es el contenido **total del envase** (20
// comprimidos de 500 mg = 10000 mg) junto con `unidad`; el stock real vive en
// `lote`. No confundir con la dosis por unidad que figura en el nombre.
export const farmaco = pgTable(
  'farmaco',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombreComercial: text('nombre_comercial').notNull(),
    // GTIN-14 del envase: se guarda como texto para no perder ceros a la
    // izquierda. No se valida el digito verificador porque los valores son
    // inventados para la demo (ver plan 027).
    gtin: varchar('gtin', { length: 14 }).notNull(),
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
  },
  (table) => [
    uniqueIndex('farmaco_gtin_uidx').on(table.gtin),
    check('farmaco_gtin_formato_check', sql`${table.gtin} ~ '^[0-9]{14}$'`),
  ],
);
