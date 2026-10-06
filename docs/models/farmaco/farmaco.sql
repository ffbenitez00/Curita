-- Catalogo de farmacos. `cantidad` es el contenido del envase (60 ml de gotas,
-- 500 mg de pastillas) junto con `unidad`; el stock real vive en `lote`.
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
