import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';
import { hospital } from './hospital.js';
import { medico } from './medico.js';
import { paciente } from './paciente.js';

// Sufijo `_enum` porque una tabla posee implicitamente un tipo con su propio
// nombre: un enum llamado `estado_receta` chocaria con la tabla homonima.
export const estadoRecetaEnum = pgEnum('estado_receta_enum', [
  'disponible',
  'consumida',
  'vencida',
]);

// Una receta es la prescripcion de un farmaco. Si el medico indica dos
// farmacos se generan dos recetas.
export const receta = pgTable(
  'receta',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idPaciente: uuid('id_paciente')
      .notNull()
      .references(() => paciente.idPersona, { onDelete: 'cascade' }),
    // Referencia medico.id_persona; el nombre de columna sigue la FK.
    // RESTRICT: no se puede borrar a un medico que ya prescribio.
    idPersona: uuid('id_persona')
      .notNull()
      .references(() => medico.idPersona, { onDelete: 'restrict' }),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'restrict' }),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    unidades: integer('unidades'),
    dosis: varchar('dosis', { length: 100 }),
    descripcion: text('descripcion'),
    fechaVencimiento: date('fecha_vencimiento'),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('receta_paciente_idx').on(table.idPaciente),
    index('receta_hospital_farmaco_idx').on(table.idHospital, table.idFarmaco),
  ],
);
