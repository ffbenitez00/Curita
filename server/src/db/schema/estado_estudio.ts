import {
  index,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { estadoEstudioEnum, estudio } from './estudio.js';
import { usuario } from './usuario.js';

export const estadoEstudio = pgTable(
  'estado_estudio',
  {
    idEstudio: uuid('id_estudio')
      .notNull()
      .references(() => estudio.id, { onDelete: 'cascade' }),
    // Secuencia global por tabla: evita la carrera de MAX(numero)+1 y el orden
    // por numero sigue siendo cronologico dentro de cada estudio.
    numero: serial('numero').notNull(),
    // Nullable: las transiciones automaticas no tienen autor.
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    estado: estadoEstudioEnum('estado').notNull(),
    /** Motivo de rechazo o comentario del revisor. */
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
    primaryKey({ columns: [table.idEstudio, table.numero] }),
    index('estado_estudio_estudio_numero_idx').on(
      table.idEstudio,
      table.numero,
    ),
  ],
);
