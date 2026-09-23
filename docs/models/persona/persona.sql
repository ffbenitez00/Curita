CREATE TYPE sexo AS ENUM ('Masculino', 'Femenino', 'Otro');

CREATE TABLE persona (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre              varchar(100) NOT NULL,
  apellido            varchar(100) NOT NULL,
  numero_documento    bigint       NOT NULL UNIQUE,
  fecha_nacimiento    date,
  sexo                sexo         NOT NULL,
  telefono            varchar(20),
  email               varchar(255),
  domicilio           varchar(255),
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX persona_email_lower_idx ON persona (lower(email));
