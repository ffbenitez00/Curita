import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { estadoReceta } from './estado_receta.js';
import { lote } from './lote.js';

// Retiro de unidades de un lote. Referencia el estado de receta que el mismo
// retiro origino, para poder recuperar la receta utilizada.
export const retiro = pgTable(
  'retiro',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idLote: uuid('id_lote').references(() => lote.id, { onDelete: 'cascade' }),
    idReceta: uuid('id_receta'),
    numeroEstadoReceta: integer('numero_estado_receta'),
    cantidad: integer('cantidad').notNull(),
    fechaRetiro: date('fecha_retiro').notNull(),
    observacion: text('observacion'),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.idReceta, table.numeroEstadoReceta],
      foreignColumns: [estadoReceta.idReceta, estadoReceta.numero],
      name: 'retiro_estado_receta_fk',
      // Ambas columnas son nullable, asi que SET NULL es valido y no choca con
      // ninguna constraint NOT NULL: al borrar el estado fisico, el retiro
      // sobrevive con ambas columnas en NULL (el check de paridad lo permite).
    }).onDelete('set null'),
    // MATCH SIMPLE no valida la FK si alguna columna es NULL: sin este check
    // (5, NULL) pasaria inadvertido.
    check(
      'retiro_estado_receta_paridad_check',
      sql`(${table.idReceta} IS NULL) = (${table.numeroEstadoReceta} IS NULL)`,
    ),
    check('retiro_cantidad_positiva_check', sql`${table.cantidad} > 0`),
    index('retiro_lote_idx').on(table.idLote),
  ],
);
