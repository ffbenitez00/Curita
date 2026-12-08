CREATE TABLE medico_especialidad (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_persona          uuid         NOT NULL,
  id_especialidad     uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre asignaciones activas: la misma pareja puede reasignarse
-- despues de una baja logica.
CREATE UNIQUE INDEX medico_especialidad_asignacion_activa_idx
  ON medico_especialidad (id_persona, id_especialidad)
  WHERE fecha_baja IS NULL;
