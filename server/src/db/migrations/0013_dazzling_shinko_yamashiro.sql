ALTER TABLE "usuario_rol" ADD COLUMN "id_asignado_por" uuid;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD COLUMN "id_revocado_por" uuid;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_asignado_por_usuario_id_fk" FOREIGN KEY ("id_asignado_por") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_revocado_por_usuario_id_fk" FOREIGN KEY ("id_revocado_por") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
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
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER usuario_rol_alcance_trg
BEFORE INSERT OR UPDATE OF id_rol, id_hospital, fecha_baja
ON usuario_rol
FOR EACH ROW
EXECUTE FUNCTION validar_usuario_rol_alcance();