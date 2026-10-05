-- Entidad debil: el estado actual de un lote es la ultima fila de esta tabla.
-- El padre (`lote`) no tiene columna de estado.
--
-- El enum lleva sufijo `_enum` porque una tabla posee implicitamente un tipo
-- con su propio nombre: un enum llamado `estado_lote` chocaria con esta tabla.
--
-- `numero` es una secuencia GLOBAL de la tabla, no por lote: asi se evita la
-- carrera de MAX(numero)+1. El orden por `numero` sigue siendo cronologico
-- dentro de cada lote.
CREATE TABLE estado_lote (
  id_lote            uuid               NOT NULL,
  numero             serial             NOT NULL,
  -- Nullable: las transiciones automaticas no tienen autor.
  id_usuario         uuid,
  estado             estado_lote_enum   NOT NULL,
  fecha_baja         timestamptz,
  fecha_alta         timestamptz        NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz       NOT NULL DEFAULT now(),
  PRIMARY KEY (id_lote, numero)
);

CREATE INDEX estado_lote_lote_numero_idx ON estado_lote (id_lote, numero);
