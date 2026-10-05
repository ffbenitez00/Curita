CREATE TYPE "public"."estado_estudio_enum" AS ENUM('pendiente', 'en_revision', 'aceptado');--> statement-breakpoint
CREATE TABLE "estado_estudio" (
	"id_estudio" uuid NOT NULL,
	"numero" serial NOT NULL,
	"id_usuario" uuid,
	"estado" "estado_estudio_enum" NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estado_estudio_id_estudio_numero_pk" PRIMARY KEY("id_estudio","numero")
);
--> statement-breakpoint
CREATE TABLE "estudio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_paciente" uuid NOT NULL,
	"id_hospital" uuid,
	"descripcion" varchar(255) NOT NULL,
	"adjunto_url" varchar(1024),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estudio_condicion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_estudio" uuid NOT NULL,
	"id_condicion" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "estado_estudio" ADD CONSTRAINT "estado_estudio_id_estudio_estudio_id_fk" FOREIGN KEY ("id_estudio") REFERENCES "public"."estudio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_estudio" ADD CONSTRAINT "estado_estudio_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estudio" ADD CONSTRAINT "estudio_id_paciente_paciente_id_persona_fk" FOREIGN KEY ("id_paciente") REFERENCES "public"."paciente"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estudio" ADD CONSTRAINT "estudio_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estudio_condicion" ADD CONSTRAINT "estudio_condicion_id_estudio_estudio_id_fk" FOREIGN KEY ("id_estudio") REFERENCES "public"."estudio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estudio_condicion" ADD CONSTRAINT "estudio_condicion_id_condicion_condicion_id_fk" FOREIGN KEY ("id_condicion") REFERENCES "public"."condicion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "estado_estudio_estudio_numero_idx" ON "estado_estudio" USING btree ("id_estudio","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "estudio_condicion_asignacion_activa_idx" ON "estudio_condicion" USING btree ("id_estudio","id_condicion") WHERE "fecha_baja" IS NULL;