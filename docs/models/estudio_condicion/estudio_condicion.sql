CREATE TABLE estudio_condicion (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_estudio          uuid         NOT NULL,
  id_condicion        uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre asignaciones activas: la misma pareja puede reasignarse
-- despues de una baja logica.
CREATE UNIQUE INDEX estudio_condicion_asignacion_activa_idx
  ON estudio_condicion (id_estudio, id_condicion)
  WHERE fecha_baja IS NULL;
