CREATE TABLE permiso_rol (
  id_permiso          uuid         NOT NULL,
  id_rol              uuid         NOT NULL,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now(),
  PRIMARY KEY (id_permiso, id_rol)
);
