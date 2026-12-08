CREATE TABLE excipiente (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre_generico     varchar(100) NOT NULL,
  nombre_quimico      varchar(100),
  descripcion         text,
  observaciones       text,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
