CREATE TABLE usuario_rol (
  id_usuario          uuid         NOT NULL,
  id_rol              uuid         NOT NULL,
  id_hospital         uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now(),
  PRIMARY KEY (id_usuario, id_rol, id_hospital)
);
