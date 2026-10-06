CREATE TYPE estado_lote_enum AS ENUM (
  'disponible',
  'vencido',
  'defectuoso',
  'descartado',
  'consumido'
);

CREATE TABLE lote (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_hospital         uuid         NOT NULL,
  id_farmaco          uuid         NOT NULL,
  fecha_fabricacion   timestamptz,
  fecha_vencimiento   timestamptz,
  cantidad            integer      NOT NULL,
  -- Se descuenta con cada retiro, siempre dentro de la misma transaccion.
  cantidad_disponible integer      NOT NULL DEFAULT 0,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT lote_cantidad_coherente_check
    CHECK (cantidad_disponible >= 0 AND cantidad_disponible <= cantidad)
);

-- id_farmaco es ON DELETE RESTRICT: el historial de consumo de un farmaco no se
-- pierde al borrarlo del catalogo.
CREATE INDEX lote_hospital_farmaco_idx ON lote (id_hospital, id_farmaco);
