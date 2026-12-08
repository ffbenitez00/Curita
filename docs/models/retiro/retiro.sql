-- Retiro de unidades de un lote. Referencia el estado de receta que el mismo
-- retiro origino, para poder recuperar la receta utilizada.
CREATE TABLE retiro (
  id                   uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_lote              uuid,
  id_receta            uuid,
  numero_estado_receta integer,
  cantidad             integer      NOT NULL,
  fecha_retiro         date         NOT NULL,
  observacion          text,
  fecha_baja           timestamptz,
  fecha_alta           timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion  timestamptz  NOT NULL DEFAULT now(),
  -- MATCH SIMPLE no valida la FK si alguna columna es NULL: sin este check
  -- (5, NULL) pasaria inadvertido.
  CONSTRAINT retiro_estado_receta_paridad_check
    CHECK ((id_receta IS NULL) = (numero_estado_receta IS NULL)),
  CONSTRAINT retiro_cantidad_positiva_check CHECK (cantidad > 0)
);

CREATE INDEX retiro_lote_idx ON retiro (id_lote);
