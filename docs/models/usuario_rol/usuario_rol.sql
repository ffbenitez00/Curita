CREATE TABLE usuario_rol (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario          uuid         NOT NULL,
  id_rol              uuid         NOT NULL,
  id_hospital         uuid,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- id_hospital NULL = rol global. Unicidad solo sobre asignaciones activas.
CREATE UNIQUE INDEX usuario_rol_asignacion_activa_idx
  ON usuario_rol (id_usuario, id_rol, id_hospital)
  NULLS NOT DISTINCT
  WHERE fecha_baja IS NULL;
