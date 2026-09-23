import { pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { permiso } from './permiso.js';
import { usuario } from './usuario.js';

export const usuarioPermiso = pgTable(
  'usuario_permiso',
  {
    idUsuario: uuid('id_usuario')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    idPermiso: uuid('id_permiso')
      .notNull()
      .references(() => permiso.id, { onDelete: 'cascade' }),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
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
  (table) => [
    primaryKey({
      columns: [table.idUsuario, table.idPermiso, table.idHospital],
    }),
  ],
);
