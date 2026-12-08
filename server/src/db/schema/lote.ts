import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';
import { hospital } from './hospital.js';

// Sufijo `_enum` porque una tabla posee implicitamente un tipo con su propio
// nombre: un enum llamado `estado_lote` chocaria con la tabla homonima.
export const estadoLoteEnum = pgEnum('estado_lote_enum', [
  'disponible',
  'vencido',
  'defectuoso',
  'descartado',
  'consumido',
]);

export const lote = pgTable(
  'lote',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Identificador externo del lote, ingresado por el usuario. */
    codigoLote: varchar('codigo_lote', { length: 64 }).notNull(),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    // RESTRICT: el historial de consumo de un farmaco no se pierde al borrarlo.
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'restrict' }),
    fechaFabricacion: timestamp('fecha_fabricacion', { withTimezone: true }),
    fechaVencimiento: timestamp('fecha_vencimiento', { withTimezone: true }),
    cantidad: integer('cantidad').notNull(),
    // Se descuenta con cada retiro, siempre dentro de la misma transaccion.
    cantidadDisponible: integer('cantidad_disponible').notNull().default(0),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('lote_hospital_farmaco_idx').on(table.idHospital, table.idFarmaco),
    uniqueIndex('lote_hospital_codigo_lote_uidx').on(
      table.idHospital,
      table.codigoLote,
    ),
    check(
      'lote_cantidad_coherente_check',
      sql`${table.cantidadDisponible} >= 0 AND ${table.cantidadDisponible} <= ${table.cantidad}`,
    ),
  ],
);
