import {
  date,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { paciente } from './paciente.js';

// El enum se declara aca porque estudio.ts es el dueno del dominio;
// estado_estudio.ts lo importa. El padre no lo usa: el estado vive en
// estado_estudio (entidad debil, PK (id_estudio, numero)).
// Sufijo `_enum` porque una tabla posee implicitamente un tipo con su propio
// nombre: un enum llamado `estado_estudio` chocaria con la tabla homonima.
export const estadoEstudioEnum = pgEnum('estado_estudio_enum', [
  'pendiente',
  'en_revision',
  'aceptado',
  'rechazado',
]);

export const estudio = pgTable('estudio', {
  id: uuid('id').primaryKey().defaultRandom(),
  idPaciente: uuid('id_paciente')
    .notNull()
    .references(() => paciente.idPersona, { onDelete: 'cascade' }),
  // Nullable a proposito: un estudio puede quedar sin hospital asociado.
  idHospital: uuid('id_hospital').references(() => hospital.id, {
    onDelete: 'set null',
  }),
  descripcion: varchar('descripcion', { length: 255 }).notNull(),
  fechaEstudio: date('fecha_estudio'),
  observaciones: text('observaciones'),
  // Compatibilidad con adjuntos externos previos. Los archivos nuevos viven en
  // `estudio_adjunto`.
  adjuntoUrl: varchar('adjunto_url', { length: 1024 }),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
