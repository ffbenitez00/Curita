CREATE TABLE usuario_permiso (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario          uuid         NOT NULL,
  id_permiso          uuid         NOT NULL,
  id_hospital         uuid,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- id_hospital NULL = permiso global. Unicidad solo sobre asignaciones activas.
CREATE UNIQUE INDEX usuario_permiso_asignacion_activa_idx
  ON usuario_permiso (id_usuario, id_permiso, id_hospital)
  NULLS NOT DISTINCT
  WHERE fecha_baja IS NULL;
