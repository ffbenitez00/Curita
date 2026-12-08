import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { estudio } from './estudio.js';

/**
 * Archivos de un estudio. Un estudio puede tener varios adjuntos, pero solo se
 * consideran activos los que no tienen `fecha_baja`.
 *
 * La `clave` es el nombre interno aleatorio en `ESTUDIOS_DIR`; el nombre
 * original solo se conserva para mostrarlo y para el `Content-Disposition` de
 * la descarga.
 */
export const estudioAdjunto = pgTable(
  'estudio_adjunto',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idEstudio: uuid('id_estudio')
      .notNull()
      .references(() => estudio.id, { onDelete: 'cascade' }),
    clave: varchar('clave', { length: 255 }).notNull(),
    nombreOriginal: varchar('nombre_original', { length: 255 }).notNull(),
    mime: varchar('mime', { length: 100 }).notNull(),
    tamano: integer('tamano').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('estudio_adjunto_estudio_idx').on(table.idEstudio),
    uniqueIndex('estudio_adjunto_clave_idx').on(table.clave),
    index('estudio_adjunto_activos_idx')
      .on(table.idEstudio, table.fechaAlta)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
