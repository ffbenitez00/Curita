import { sql } from 'drizzle-orm';
import {
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const hospital = pgTable(
  'hospital',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull().unique(),
    cuit: varchar('cuit', { length: 13 }).notNull().unique(),
    telefono: varchar('telefono', { length: 20 }),
    email: varchar('email', { length: 255 }),
    // Carpeta opaca donde vive el logo (`<logo_token>/hospital-logo.png`).
    // No deriva del id: la URL pública tampoco expone la PK del hospital.
    logoToken: varchar('logo_token', { length: 64 }).unique(),
    direccion: varchar('direccion', { length: 255 }),
    ciudad: varchar('ciudad', { length: 100 }),
    provincia: varchar('provincia', { length: 100 }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Tolerancia para llegar a un turno, en minutos. NULL = sin configurar
    // (el negocio usa su default). Se escribe con `hospitales.configurar`.
    minutosTolerancia: integer('minutos_tolerancia'),
  },
  (table) => [
    uniqueIndex('hospital_email_lower_idx').on(sql`lower(${table.email})`),
  ],
);
