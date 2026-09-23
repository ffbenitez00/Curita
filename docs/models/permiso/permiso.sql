CREATE TABLE permiso (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre              varchar(100) NOT NULL UNIQUE,
  descripcion         varchar(255),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
