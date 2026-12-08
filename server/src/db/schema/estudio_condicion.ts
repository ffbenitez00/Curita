import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { condicion } from './condicion.js';
import { estudio } from './estudio.js';

export const estudioCondicion = pgTable(
  'estudio_condicion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idEstudio: uuid('id_estudio')
      .notNull()
      .references(() => estudio.id, { onDelete: 'cascade' }),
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
    uniqueIndex('estudio_condicion_asignacion_activa_idx')
      .on(table.idEstudio, table.idCondicion)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
