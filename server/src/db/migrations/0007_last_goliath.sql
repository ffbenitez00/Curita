CREATE TYPE "public"."estado_turno_enum" AS ENUM('disponible', 'solicitado', 'en_espera', 'en_atencion', 'atendido', 'cancelado');--> statement-breakpoint
CREATE TABLE "consultorio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" integer NOT NULL,
	"id_hospital" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estado_turno" (
	"id_turno" uuid NOT NULL,
	"numero" serial NOT NULL,
	"id_usuario" uuid,
	"id_paciente" uuid,
	"id_consultorio" uuid,
	"estado" "estado_turno_enum" NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estado_turno_id_turno_numero_pk" PRIMARY KEY("id_turno","numero")
);
--> statement-breakpoint
CREATE TABLE "turno" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_hospital" uuid NOT NULL,
	"id_persona" uuid NOT NULL,
	"id_especialidad" uuid NOT NULL,
	"fecha" date NOT NULL,
	"hora_inicio" time NOT NULL,
	"hora_fin" time NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turno_horas_coherentes_check" CHECK ("turno"."hora_fin" > "turno"."hora_inicio")
);
--> statement-breakpoint
CREATE TABLE "visita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_paciente" uuid NOT NULL,
	"id_turno" uuid NOT NULL,
	"numero_estado_turno" integer NOT NULL,
	"observacion" text,
	"diagnostico" varchar(255),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "consultorio" ADD CONSTRAINT "consultorio_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_turno" ADD CONSTRAINT "estado_turno_id_turno_turno_id_fk" FOREIGN KEY ("id_turno") REFERENCES "public"."turno"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_turno" ADD CONSTRAINT "estado_turno_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_turno" ADD CONSTRAINT "estado_turno_id_paciente_paciente_id_persona_fk" FOREIGN KEY ("id_paciente") REFERENCES "public"."paciente"("id_persona") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_turno" ADD CONSTRAINT "estado_turno_id_consultorio_consultorio_id_fk" FOREIGN KEY ("id_consultorio") REFERENCES "public"."consultorio"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turno" ADD CONSTRAINT "turno_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turno" ADD CONSTRAINT "turno_id_persona_medico_id_persona_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."medico"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turno" ADD CONSTRAINT "turno_id_especialidad_especialidad_id_fk" FOREIGN KEY ("id_especialidad") REFERENCES "public"."especialidad"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visita" ADD CONSTRAINT "visita_id_paciente_paciente_id_persona_fk" FOREIGN KEY ("id_paciente") REFERENCES "public"."paciente"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visita" ADD CONSTRAINT "visita_estado_turno_fk" FOREIGN KEY ("id_turno","numero_estado_turno") REFERENCES "public"."estado_turno"("id_turno","numero") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "consultorio_hospital_numero_activo_idx" ON "consultorio" USING btree ("id_hospital","numero") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE INDEX "estado_turno_turno_numero_idx" ON "estado_turno" USING btree ("id_turno","numero");--> statement-breakpoint
CREATE INDEX "turno_hospital_fecha_idx" ON "turno" USING btree ("id_hospital","fecha");--> statement-breakpoint
CREATE INDEX "turno_medico_fecha_idx" ON "turno" USING btree ("id_persona","fecha");--> statement-breakpoint
CREATE INDEX "turno_especialidad_idx" ON "turno" USING btree ("id_especialidad");--> statement-breakpoint
CREATE INDEX "visita_paciente_idx" ON "visita" USING btree ("id_paciente");