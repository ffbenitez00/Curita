-- Entidad debil: el estado actual de un estudio es la ultima fila de esta
-- tabla. El padre (`estudio`) no tiene columna de estado.
--
-- El enum lleva sufijo `_enum` porque una tabla posee implicitamente un tipo
-- con su propio nombre: un enum llamado `estado_estudio` chocaria con esta
-- tabla homonima.
--
-- `numero` es una secuencia GLOBAL de la tabla, no por estudio: asi se evita la
-- carrera de MAX(numero)+1. El orden por `numero` sigue siendo cronologico
-- dentro de cada estudio, aunque dos estudios distintos tengan cada uno su
-- `numero = 1`.
CREATE TABLE estado_estudio (
  id_estudio          uuid                 NOT NULL,
  numero              serial               NOT NULL,
  -- Nullable: las transiciones automaticas no tienen autor.
  id_usuario          uuid,
  estado              estado_estudio_enum  NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz          NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz          NOT NULL DEFAULT now(),
  PRIMARY KEY (id_estudio, numero)
);

-- Sopla el indice que usa el LATERAL que lee el estado actual.
CREATE INDEX estado_estudio_estudio_numero_idx
  ON estado_estudio (id_estudio, numero);
