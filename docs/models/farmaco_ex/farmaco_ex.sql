CREATE TABLE farmaco_ex (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_farmaco          uuid         NOT NULL,
  id_excipiente       uuid         NOT NULL,
  cantidad            integer,
  unidad              varchar(20),
  funcion             varchar(100),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre asignaciones activas: la misma pareja puede reasignarse
-- despues de una baja logica.
CREATE UNIQUE INDEX farmaco_ex_asignacion_activa_idx
  ON farmaco_ex (id_farmaco, id_excipiente)
  WHERE fecha_baja IS NULL;
