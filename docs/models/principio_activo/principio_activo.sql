CREATE TABLE principio_activo (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_atc          varchar(20),
  nombre_generico     varchar(100) NOT NULL,
  nombre_quimico      varchar(100),
  descripcion         text,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
