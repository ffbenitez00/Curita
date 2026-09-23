CREATE TABLE hospital (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre              varchar(100) NOT NULL UNIQUE,
  cuit                varchar(13)  NOT NULL UNIQUE,
  telefono            varchar(20),
  email               varchar(255),
  direccion           varchar(255),
  ciudad              varchar(100),
  provincia           varchar(100),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX hospital_email_lower_idx ON hospital (lower(email));
