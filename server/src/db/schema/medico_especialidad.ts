import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { especialidad } from './especialidad.js';
import { medico } from './medico.js';

export const medicoEspecialidad = pgTable(
  'medico_especialidad',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idPersona: uuid('id_persona')
      .notNull()
      .references(() => medico.idPersona, { onDelete: 'cascade' }),
    idEspecialidad: uuid('id_especialidad')
      .notNull()
      .references(() => especialidad.id, { onDelete: 'cascade' }),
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
    uniqueIndex('medico_especialidad_asignacion_activa_idx')
      .on(table.idPersona, table.idEspecialidad)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
