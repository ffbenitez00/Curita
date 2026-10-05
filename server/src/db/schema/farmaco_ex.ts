import { sql } from 'drizzle-orm';
import {
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { excipiente } from './excipiente.js';
import { farmaco } from './farmaco.js';

export const farmacoEX = pgTable(
  'farmaco_ex',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    idExcipiente: uuid('id_excipiente')
      .notNull()
      .references(() => excipiente.id, { onDelete: 'cascade' }),
    cantidad: integer('cantidad'),
    unidad: varchar('unidad', { length: 20 }),
    funcion: varchar('funcion', { length: 100 }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Unicidad solo entre asignaciones activas: la misma pareja puede
    // reasignarse despues de una baja logica.
    uniqueIndex('farmaco_ex_asignacion_activa_idx')
      .on(table.idFarmaco, table.idExcipiente)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
