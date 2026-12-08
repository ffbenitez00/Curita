-- Entidad debil: el estado actual de una receta es la ultima fila de esta tabla.
-- El padre (`receta`) no tiene columna de estado.
--
-- El enum lleva sufijo `_enum` porque una tabla posee implicitamente un tipo
-- con su propio nombre: un enum llamado `estado_receta` chocaria con esta tabla.
--
-- `numero` es una secuencia GLOBAL de la tabla, no por receta: asi se evita la
-- carrera de MAX(numero)+1.
CREATE TABLE estado_receta (
  id_receta          uuid                NOT NULL,
  numero             serial              NOT NULL,
  -- Nullable: las transiciones automaticas no tienen autor.
  id_usuario         uuid,
  estado             estado_receta_enum  NOT NULL,
  fecha_baja         timestamptz,
  fecha_alta         timestamptz         NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz        NOT NULL DEFAULT now(),
  PRIMARY KEY (id_receta, numero)
);

CREATE INDEX estado_receta_receta_numero_idx ON estado_receta (id_receta, numero);
