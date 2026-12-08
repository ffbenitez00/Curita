CREATE TABLE "enfermero" (
	"id_persona" uuid PRIMARY KEY NOT NULL,
	"numero_matricula" varchar(20) NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "especialidad" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"descripcion" varchar(255),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "farmaceuta" (
	"id_persona" uuid PRIMARY KEY NOT NULL,
	"numero_matricula" varchar(20) NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medico" (
	"id_persona" uuid PRIMARY KEY NOT NULL,
	"numero_matricula" varchar(20) NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medico_especialidad" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_persona" uuid NOT NULL,
	"id_especialidad" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profesional" (
	"id_persona" uuid PRIMARY KEY NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "enfermero" ADD CONSTRAINT "enfermero_id_persona_profesional_id_persona_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."profesional"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farmaceuta" ADD CONSTRAINT "farmaceuta_id_persona_profesional_id_persona_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."profesional"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico" ADD CONSTRAINT "medico_id_persona_profesional_id_persona_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."profesional"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico_especialidad" ADD CONSTRAINT "medico_especialidad_id_persona_medico_id_persona_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."medico"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medico_especialidad" ADD CONSTRAINT "medico_especialidad_id_especialidad_especialidad_id_fk" FOREIGN KEY ("id_especialidad") REFERENCES "public"."especialidad"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profesional" ADD CONSTRAINT "profesional_id_persona_persona_id_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."persona"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "enfermero_numero_matricula_activo_idx" ON "enfermero" USING btree ("numero_matricula") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "especialidad_nombre_activo_idx" ON "especialidad" USING btree ("nombre") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "farmaceuta_numero_matricula_activo_idx" ON "farmaceuta" USING btree ("numero_matricula") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "medico_numero_matricula_activo_idx" ON "medico" USING btree ("numero_matricula") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "medico_especialidad_asignacion_activa_idx" ON "medico_especialidad" USING btree ("id_persona","id_especialidad") WHERE "fecha_baja" IS NULL;