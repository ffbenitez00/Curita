-- Una receta es la prescripcion de un farmaco. Si el medico indica dos
-- farmacos se generan dos recetas.
CREATE TABLE receta (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_paciente         uuid         NOT NULL,
  -- Referencia medico.id_persona: solo un medico puede prescribir.
  id_persona          uuid         NOT NULL,
  id_farmaco          uuid         NOT NULL,
  id_hospital         uuid         NOT NULL,
  unidades           integer,
  dosis              varchar(100),
  descripcion         text,
  fecha_vencimiento   date,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX receta_paciente_idx ON receta (id_paciente);
CREATE INDEX receta_hospital_farmaco_idx ON receta (id_hospital, id_farmaco);
