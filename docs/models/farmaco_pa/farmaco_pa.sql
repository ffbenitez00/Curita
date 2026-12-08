CREATE TABLE farmaco_pa (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_farmaco          uuid         NOT NULL,
  id_principio_activo uuid         NOT NULL,
  cantidad            integer,
  unidad              varchar(20),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre asignaciones activas: la misma pareja puede reasignarse
-- despues de una baja logica.
CREATE UNIQUE INDEX farmaco_pa_asignacion_activa_idx
  ON farmaco_pa (id_farmaco, id_principio_activo)
  WHERE fecha_baja IS NULL;
