CREATE TABLE especialidad (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre              varchar(100) NOT NULL,
  descripcion         varchar(255),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre especialidades activas: una liberada por una baja logica
-- puede volver a crearse.
CREATE UNIQUE INDEX especialidad_nombre_activo_idx
  ON especialidad (nombre)
  WHERE fecha_baja IS NULL;
