import { pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';

import { permiso } from './permiso.js';
import { rol } from './rol.js';

export const permisoRol = pgTable(
  'permiso_rol',
  {
    idPermiso: uuid('id_permiso')
      .notNull()
      .references(() => permiso.id, { onDelete: 'cascade' }),
    idRol: uuid('id_rol')
      .notNull()
      .references(() => rol.id, { onDelete: 'cascade' }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.idPermiso, table.idRol] })],
);
