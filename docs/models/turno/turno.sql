CREATE TYPE estado_turno_enum AS ENUM (
  'disponible',
  'solicitado',
  'en_espera',
  'en_atencion',
  'atendido',
  'cancelado'
);

CREATE TABLE turno (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_hospital         uuid         NOT NULL,
  -- Referencia medico.id_persona: no cualquier persona, solo un medico.
  id_persona          uuid         NOT NULL,
  id_especialidad     uuid         NOT NULL,
  fecha               date         NOT NULL,
  -- Horas del dia, no instantes: se combinan con `fecha`.
  hora_inicio         time         NOT NULL,
  hora_fin            time         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT turno_horas_coherentes_check CHECK (hora_fin > hora_inicio)
);

CREATE INDEX turno_hospital_fecha_idx ON turno (id_hospital, fecha);
CREATE INDEX turno_medico_fecha_idx ON turno (id_persona, fecha);
CREATE INDEX turno_especialidad_idx ON turno (id_especialidad);
