CREATE TABLE contraindicado_en (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_farmaco          uuid         NOT NULL,
  id_condicion        uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre asignaciones activas: la misma pareja puede reasignarse
-- despues de una baja logica.
CREATE UNIQUE INDEX contraindicado_en_asignacion_activa_idx
  ON contraindicado_en (id_farmaco, id_condicion)
  WHERE fecha_baja IS NULL;
