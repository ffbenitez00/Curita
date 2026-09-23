CREATE TABLE usuario (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_persona          uuid         NOT NULL UNIQUE,
  password_hash       varchar(255) NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
