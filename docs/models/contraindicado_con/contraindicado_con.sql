-- El MER declaraba dos columnas `id_farmaco`; la segunda se renombra para que
-- ambas FKs puedan tener constraint propio.
CREATE TABLE contraindicado_con (
  id                      uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_farmaco              uuid         NOT NULL,
  id_farmaco_relacionado  uuid         NOT NULL,
  fecha_baja              timestamptz,
  fecha_alta              timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion     timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT contraindicado_con_distintos_check
    CHECK (id_farmaco <> id_farmaco_relacionado)
);

-- Unicidad solo entre asignaciones activas.
CREATE UNIQUE INDEX contraindicado_con_asignacion_activa_idx
  ON contraindicado_con (id_farmaco, id_farmaco_relacionado)
  WHERE fecha_baja IS NULL;
