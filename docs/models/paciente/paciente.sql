CREATE TABLE paciente (
  id_persona          uuid         PRIMARY KEY,
  obra_social         varchar(100),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
