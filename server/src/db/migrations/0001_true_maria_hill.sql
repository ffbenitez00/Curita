ALTER TABLE "usuario_permiso" DROP CONSTRAINT "usuario_permiso_id_usuario_id_permiso_id_hospital_pk";--> statement-breakpoint
ALTER TABLE "usuario_rol" DROP CONSTRAINT "usuario_rol_id_usuario_id_rol_id_hospital_pk";--> statement-breakpoint
ALTER TABLE "usuario_permiso" ALTER COLUMN "id_hospital" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario_rol" ALTER COLUMN "id_hospital" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario_permiso" ADD COLUMN "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD COLUMN "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "usuario_permiso_asignacion_activa_idx" ON "usuario_permiso" USING btree ("id_usuario","id_permiso","id_hospital") NULLS NOT DISTINCT WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "usuario_rol_asignacion_activa_idx" ON "usuario_rol" USING btree ("id_usuario","id_rol","id_hospital") NULLS NOT DISTINCT WHERE "fecha_baja" IS NULL;