-- Registra la atencion de un turno. Referencia el estado de turno concreto
-- (id_turno, numero_estado_turno) en el que se produjo la visita, no solo el
-- turno: asi queda trazable en que momento de la historia clinica ocurrio.
CREATE TABLE visita (
  id                   uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_paciente          uuid         NOT NULL,
  id_turno             uuid         NOT NULL,
  numero_estado_turno  integer      NOT NULL,
  observacion          text,
  diagnostico          varchar(255),
  fecha_baja           timestamptz,
  fecha_alta           timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion  timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX visita_paciente_idx ON visita (id_paciente);
