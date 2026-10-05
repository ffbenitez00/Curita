import { sql } from 'drizzle-orm';
import {
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { profesional } from './profesional.js';

export const farmaceuta = pgTable(
  'farmaceuta',
  {
    idPersona: uuid('id_persona')
      .primaryKey()
      .references(() => profesional.idPersona, { onDelete: 'cascade' }),
    numeroMatricula: varchar('numero_matricula', { length: 20 }).notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Unicidad solo entre farmaceutas activos: una matricula liberada por una
    // baja logica puede volver a asignarse.
    uniqueIndex('farmaceuta_numero_matricula_activo_idx')
      .on(table.numeroMatricula)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
