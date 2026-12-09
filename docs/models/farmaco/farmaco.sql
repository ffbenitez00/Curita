-- Catalogo de farmacos. `cantidad` es el contenido total del envase (20
-- comprimidos de 500 mg = 10000 mg) junto con `unidad`; el stock real vive en
-- `lote`. No confundir con la dosis por unidad que figura en el nombre.
CREATE TABLE farmaco (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre_comercial    text         NOT NULL,
  descripcion         text,
  presentacion        varchar(100),
  cantidad            integer,
  unidad              varchar(20),
  laboratorio         text,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);
