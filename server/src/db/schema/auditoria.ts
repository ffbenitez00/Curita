import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { usuario } from './usuario.js';

/**
 * Bitacora general de auditoria. Es append-only: la API solo inserta y lee.
 * Los datos sensibles se redactan antes de llegar al repositorio.
 */
export const auditoria = pgTable(
  'auditoria',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    idHospital: uuid('id_hospital').references(() => hospital.id, {
      onDelete: 'set null',
    }),
    rol: varchar('rol', { length: 50 }),
    modulo: varchar('modulo', { length: 50 }).notNull(),
    accion: varchar('accion', { length: 50 }).notNull(),
    entidad: varchar('entidad', { length: 100 }),
    idEntidad: varchar('id_entidad', { length: 100 }),
    descripcion: text('descripcion').notNull(),
    datos: jsonb('datos').$type<Record<string, unknown> | null>(),
    ip: varchar('ip', { length: 64 }),
    userAgent: varchar('user_agent', { length: 512 }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('auditoria_fecha_idx').on(table.fechaAlta),
    index('auditoria_modulo_fecha_idx').on(table.modulo, table.fechaAlta),
    index('auditoria_usuario_fecha_idx').on(table.idUsuario, table.fechaAlta),
    index('auditoria_hospital_fecha_idx').on(table.idHospital, table.fechaAlta),
    index('auditoria_entidad_idx').on(table.entidad, table.idEntidad),
  ],
);
