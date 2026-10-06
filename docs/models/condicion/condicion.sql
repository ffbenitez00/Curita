CREATE TABLE condicion (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre              varchar(100) NOT NULL,
  tipo                varchar(100),
  descripcion         text,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre condiciones activas: una liberada por una baja logica
-- puede volver a crearse.
CREATE UNIQUE INDEX condicion_nombre_activo_idx
  ON condicion (nombre)
  WHERE fecha_baja IS NULL;
