import { sql } from 'drizzle-orm';
import {
  check,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';

export const contraindicadoCon = pgTable(
  'contraindicado_con',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    // El MER declaraba dos columnas `id_farmaco`; la segunda se renombra.
    idFarmacoRelacionado: uuid('id_farmaco_relacionado')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Unicidad solo entre asignaciones activas.
    uniqueIndex('contraindicado_con_asignacion_activa_idx')
      .on(table.idFarmaco, table.idFarmacoRelacionado)
      .where(sql`${table.fechaBaja} is null`),
    // Un farmaco no puede ser contraindicado consigo mismo.
    check(
      'contraindicado_con_distintos_check',
      sql`${table.idFarmaco} <> ${table.idFarmacoRelacionado}`,
    ),
  ],
);
