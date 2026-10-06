import {
  index,
  pgTable,
  primaryKey,
  serial,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { consultorio } from './consultorio.js';
import { paciente } from './paciente.js';
import { estadoTurnoEnum, turno } from './turno.js';
import { usuario } from './usuario.js';

export const estadoTurno = pgTable(
  'estado_turno',
  {
    idTurno: uuid('id_turno')
      .notNull()
      .references(() => turno.id, { onDelete: 'cascade' }),
    // Secuencia global por tabla: evita la carrera de MAX(numero)+1 y el orden
    // por numero sigue siendo cronologico dentro de cada turno.
    numero: serial('numero').notNull(),
    // Nullable: las transiciones automaticas no tienen autor.
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    idPaciente: uuid('id_paciente').references(() => paciente.idPersona, {
      onDelete: 'set null',
    }),
    // El MER declaraba (numero_consultorio, id_hospital); con PK propia en
    // consultorio alcanza una sola columna.
    idConsultorio: uuid('id_consultorio').references(() => consultorio.id, {
      onDelete: 'set null',
    }),
    estado: estadoTurnoEnum('estado').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.idTurno, table.numero] }),
    index('estado_turno_turno_numero_idx').on(table.idTurno, table.numero),
  ],
);
