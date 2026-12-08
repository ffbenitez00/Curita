-- Entidad debil: el estado actual de un turno es la ultima fila de esta tabla.
-- El padre (`turno`) no tiene columna de estado.
--
-- El enum lleva sufijo `_enum` porque una tabla posee implicitamente un tipo
-- con su propio nombre: un enum llamado `estado_turno` chocaria con esta tabla.
--
-- `numero` es una secuencia GLOBAL de la tabla, no por turno: asi se evita la
-- carrera de MAX(numero)+1. El orden por `numero` sigue siendo cronologico
-- dentro de cada turno, aunque dos turnos distintos tengan cada uno su
-- `numero = 1`.
--
-- `id_paciente` y `id_consultorio` se llenan al asignar/atender el turno, no al
-- crearlo: por eso son nullable.
CREATE TABLE estado_turno (
  id_turno           uuid                NOT NULL,
  numero             serial              NOT NULL,
  -- Nullable: las transiciones automaticas no tienen autor.
  id_usuario         uuid,
  id_paciente        uuid,
  id_consultorio     uuid,
  estado             estado_turno_enum   NOT NULL,
  fecha_baja         timestamptz,
  fecha_alta         timestamptz         NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz        NOT NULL DEFAULT now(),
  PRIMARY KEY (id_turno, numero)
);

CREATE INDEX estado_turno_turno_numero_idx
  ON estado_turno (id_turno, numero);
