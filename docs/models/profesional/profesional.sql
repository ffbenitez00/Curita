-- Marca que la persona es profesional de la salud. Los subtipos (medico,
-- enfermero, farmaceuta) cuelgan de esta tabla.
CREATE TABLE profesional (
  id_persona          uuid        PRIMARY KEY,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz NOT NULL DEFAULT now()
);
