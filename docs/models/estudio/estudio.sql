CREATE TYPE estado_estudio_enum AS ENUM ('pendiente', 'en_revision', 'aceptado');

CREATE TABLE estudio (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_paciente         uuid         NOT NULL,
  -- Nullable a proposito: un estudio puede quedar sin hospital asociado.
  id_hospital         uuid,
  descripcion         varchar(255) NOT NULL,
  adjunto_url         varchar(1024),
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
