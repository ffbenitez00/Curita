CREATE TABLE consultorio (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  numero              integer      NOT NULL,
  id_hospital         uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- El numero de consultorio es unico por hospital, no global.
CREATE UNIQUE INDEX consultorio_hospital_numero_activo_idx
  ON consultorio (id_hospital, numero)
  WHERE fecha_baja IS NULL;
