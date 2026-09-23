CREATE TABLE usuario_permiso (
  id_usuario          uuid         NOT NULL,
  id_permiso          uuid         NOT NULL,
  id_hospital         uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now(),
  PRIMARY KEY (id_usuario, id_permiso, id_hospital)
);
