import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { condicion } from './condicion.js';
import { farmaco } from './farmaco.js';

export const contraindicadoEn = pgTable(
  'contraindicado_en',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    idCondicion: uuid('id_condicion')
      .notNull()
      .references(() => condicion.id, { onDelete: 'cascade' }),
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
    uniqueIndex('contraindicado_en_asignacion_activa_idx')
      .on(table.idFarmaco, table.idCondicion)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
