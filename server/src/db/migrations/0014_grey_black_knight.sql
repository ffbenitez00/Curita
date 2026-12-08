CREATE TABLE "auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_usuario" uuid,
	"id_hospital" uuid,
	"rol" varchar(50),
	"modulo" varchar(50) NOT NULL,
	"accion" varchar(50) NOT NULL,
	"entidad" varchar(100),
	"id_entidad" varchar(100),
	"descripcion" text NOT NULL,
	"datos" jsonb,
	"ip" varchar(64),
	"user_agent" varchar(512),
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estudio_adjunto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_estudio" uuid NOT NULL,
	"clave" varchar(255) NOT NULL,
	"nombre_original" varchar(255) NOT NULL,
	"mime" varchar(100) NOT NULL,
	"tamano" integer NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "condicion" ADD COLUMN "id_usuario_ultima_modificacion" uuid;--> statement-breakpoint
ALTER TABLE "condicion" ADD COLUMN "id_hospital_ultima_modificacion" uuid;--> statement-breakpoint
ALTER TABLE "estado_estudio" ADD COLUMN "observacion" text;--> statement-breakpoint
ALTER TABLE "estudio" ADD COLUMN "fecha_estudio" date;--> statement-breakpoint
ALTER TABLE "estudio" ADD COLUMN "observaciones" text;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estudio_adjunto" ADD CONSTRAINT "estudio_adjunto_id_estudio_estudio_id_fk" FOREIGN KEY ("id_estudio") REFERENCES "public"."estudio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auditoria_fecha_idx" ON "auditoria" USING btree ("fecha_alta");--> statement-breakpoint
CREATE INDEX "auditoria_modulo_fecha_idx" ON "auditoria" USING btree ("modulo","fecha_alta");--> statement-breakpoint
CREATE INDEX "auditoria_usuario_fecha_idx" ON "auditoria" USING btree ("id_usuario","fecha_alta");--> statement-breakpoint
CREATE INDEX "auditoria_hospital_fecha_idx" ON "auditoria" USING btree ("id_hospital","fecha_alta");--> statement-breakpoint
CREATE INDEX "auditoria_entidad_idx" ON "auditoria" USING btree ("entidad","id_entidad");--> statement-breakpoint
CREATE INDEX "estudio_adjunto_estudio_idx" ON "estudio_adjunto" USING btree ("id_estudio");--> statement-breakpoint
CREATE UNIQUE INDEX "estudio_adjunto_clave_idx" ON "estudio_adjunto" USING btree ("clave");--> statement-breakpoint
CREATE INDEX "estudio_adjunto_activos_idx" ON "estudio_adjunto" USING btree ("id_estudio","fecha_alta") WHERE "estudio_adjunto"."fecha_baja" is null;--> statement-breakpoint
ALTER TABLE "condicion" ADD CONSTRAINT "condicion_id_usuario_ultima_modificacion_usuario_id_fk" FOREIGN KEY ("id_usuario_ultima_modificacion") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "condicion" ADD CONSTRAINT "condicion_id_hospital_ultima_modificacion_hospital_id_fk" FOREIGN KEY ("id_hospital_ultima_modificacion") REFERENCES "public"."hospital"("id") ON DELETE set null ON UPDATE no action;