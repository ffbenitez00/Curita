CREATE TABLE usuario_rol (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario          uuid         NOT NULL,
  id_rol              uuid         NOT NULL,
  id_hospital         uuid,
  id_asignado_por     uuid,
  id_revocado_por     uuid,
  fecha_baja          timestamptz,
  fecha_alta          timestamptz  NOT NULL DEFAULT now(),
  fecha_actualizacion timestamptz  NOT NULL DEFAULT now()
);

-- id_hospital NULL = rol global. Unicidad solo sobre asignaciones activas.
CREATE UNIQUE INDEX usuario_rol_asignacion_activa_idx
  ON usuario_rol (id_usuario, id_rol, id_hospital)
  NULLS NOT DISTINCT
  WHERE fecha_baja IS NULL;

-- Trigger de alcance: SUPER_ADMIN y PACIENTE solo con id_hospital NULL; el
-- resto de los roles exige hospital. Se valida al insertar y al cambiar rol,
-- hospital o fecha de baja (reactivación).
CREATE OR REPLACE FUNCTION validar_usuario_rol_alcance()
RETURNS trigger AS $$
DECLARE
  nombre_rol text;
BEGIN
  IF NEW.fecha_baja IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT nombre INTO nombre_rol FROM rol WHERE id = NEW.id_rol;
  IF nombre_rol IS NULL THEN
    RAISE EXCEPTION 'Rol inexistente: %', NEW.id_rol;
  END IF;

  IF nombre_rol IN ('SUPER_ADMIN', 'PACIENTE') THEN
    IF NEW.id_hospital IS NOT NULL THEN
      RAISE EXCEPTION 'El rol % debe ser global', nombre_rol;
    END IF;
  ELSE
    IF NEW.id_hospital IS NULL THEN
      RAISE EXCEPTION 'El rol % requiere hospital', nombre_rol;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER usuario_rol_alcance_trg
BEFORE INSERT OR UPDATE OF id_rol, id_hospital, fecha_baja
ON usuario_rol
FOR EACH ROW
EXECUTE FUNCTION validar_usuario_rol_alcance();
