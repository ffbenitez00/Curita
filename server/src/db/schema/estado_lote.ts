import {
  index,
  pgTable,
  primaryKey,
  serial,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { estadoLoteEnum, lote } from './lote.js';
import { usuario } from './usuario.js';

export const estadoLote = pgTable(
  'estado_lote',
  {
    idLote: uuid('id_lote')
      .notNull()
      .references(() => lote.id, { onDelete: 'cascade' }),
    // Secuencia global por tabla: evita la carrera de MAX(numero)+1 y el orden
    // por numero sigue siendo cronologico dentro de cada lote.
    numero: serial('numero').notNull(),
    // Nullable: las transiciones automaticas no tienen autor.
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    estado: estadoLoteEnum('estado').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.idLote, table.numero] }),
    index('estado_lote_lote_numero_idx').on(table.idLote, table.numero),
  ],
);
