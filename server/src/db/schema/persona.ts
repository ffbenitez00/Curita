import { sql } from 'drizzle-orm';
import {
  bigint,
  date,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const sexo = pgEnum('sexo', ['Masculino', 'Femenino', 'Otro']);

export const persona = pgTable(
  'persona',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    apellido: varchar('apellido', { length: 100 }).notNull(),
    numeroDocumento: bigint('numero_documento', { mode: 'number' })
      .notNull()
      .unique(),
    fechaNacimiento: date('fecha_nacimiento'),
    sexo: sexo('sexo').notNull(),
    telefono: varchar('telefono', { length: 20 }),
    email: varchar('email', { length: 255 }),
    domicilio: varchar('domicilio', { length: 255 }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('persona_email_lower_idx').on(sql`lower(${table.email})`),
  ],
);
