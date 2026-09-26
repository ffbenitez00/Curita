import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { permiso } from './permiso.js';
import { usuario } from './usuario.js';

export const usuarioPermiso = pgTable(
  'usuario_permiso',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idUsuario: uuid('id_usuario')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    idPermiso: uuid('id_permiso')
      .notNull()
      .references(() => permiso.id, { onDelete: 'cascade' }),
    idHospital: uuid('id_hospital').references(() => hospital.id, {
      onDelete: 'cascade',
    }),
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
    // Índice único parcial sobre asignaciones activas. El modificador
    // NULLS NOT DISTINCT se aplica a mano en la migración 0001 porque la
    // versión instalada de drizzle no puede expresarlo: no recrear con db:push.
    uniqueIndex('usuario_permiso_asignacion_activa_idx')
      .on(table.idUsuario, table.idPermiso, table.idHospital)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
