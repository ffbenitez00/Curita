import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { usuario } from './usuario.js';

export const condicion = pgTable(
  'condicion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    tipo: varchar('tipo', { length: 100 }),
    descripcion: text('descripcion'),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Contexto de la ultima escritura. El hospital es informativo: el catalogo
    // es global y un HOSPITAL_ADMIN impacta a todos los hospitales.
    idUsuarioUltimaModificacion: uuid(
      'id_usuario_ultima_modificacion',
    ).references(() => usuario.id, { onDelete: 'set null' }),
    idHospitalUltimaModificacion: uuid(
      'id_hospital_ultima_modificacion',
    ).references(() => hospital.id, { onDelete: 'set null' }),
  },
  (table) => [
    // Unicidad solo entre condiciones activas: una liberada por una baja logica
    // puede volver a crearse.
    uniqueIndex('condicion_nombre_activo_idx')
      .on(table.nombre)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
