import { sql } from 'drizzle-orm';
import {
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';
import { principioActivo } from './principio_activo.js';

export const farmacoPA = pgTable(
  'farmaco_pa',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    idPrincipioActivo: uuid('id_principio_activo')
      .notNull()
      .references(() => principioActivo.id, { onDelete: 'cascade' }),
    cantidad: integer('cantidad'),
    unidad: varchar('unidad', { length: 20 }),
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
    uniqueIndex('farmaco_pa_asignacion_activa_idx')
      .on(table.idFarmaco, table.idPrincipioActivo)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
