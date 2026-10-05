import {
  index,
  pgTable,
  primaryKey,
  serial,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { estadoRecetaEnum, receta } from './receta.js';
import { usuario } from './usuario.js';

export const estadoReceta = pgTable(
  'estado_receta',
  {
    idReceta: uuid('id_receta')
      .notNull()
      .references(() => receta.id, { onDelete: 'cascade' }),
    // Secuencia global por tabla: evita la carrera de MAX(numero)+1 y el orden
    // por numero sigue siendo cronologico dentro de cada receta.
    numero: serial('numero').notNull(),
    // Nullable: las transiciones automaticas no tienen autor.
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    estado: estadoRecetaEnum('estado').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.idReceta, table.numero] }),
    index('estado_receta_receta_numero_idx').on(table.idReceta, table.numero),
  ],
);
