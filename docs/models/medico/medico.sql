CREATE TABLE medico (
  id_persona          uuid         PRIMARY KEY,
  numero_matricula    varchar(20)  NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- Unicidad solo entre medicos activos: una matricula liberada por una baja
-- logica puede volver a asignarse.
CREATE UNIQUE INDEX medico_numero_matricula_activo_idx
  ON medico (numero_matricula)
  WHERE fecha_baja IS NULL;
