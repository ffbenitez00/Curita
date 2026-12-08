import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { rol } from './rol.js';
import { usuario } from './usuario.js';

export const usuarioRol = pgTable(
  'usuario_rol',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idUsuario: uuid('id_usuario')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    idRol: uuid('id_rol')
      .notNull()
      .references(() => rol.id, { onDelete: 'cascade' }),
    idHospital: uuid('id_hospital').references(() => hospital.id, {
      onDelete: 'cascade',
    }),
    /** Usuario que asigno o reactivo la autorizacion. */
    idAsignadoPor: uuid('id_asignado_por').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    /** Usuario que revoco la autorizacion. */
    idRevocadoPor: uuid('id_revocado_por').references(() => usuario.id, {
      onDelete: 'set null',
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
    uniqueIndex('usuario_rol_asignacion_activa_idx')
      .on(table.idUsuario, table.idRol, table.idHospital)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
