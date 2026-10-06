CREATE TYPE "public"."estado_lote_enum" AS ENUM('disponible', 'vencido', 'defectuoso', 'descartado', 'consumido');--> statement-breakpoint
CREATE TYPE "public"."estado_receta_enum" AS ENUM('disponible', 'consumida', 'vencida');--> statement-breakpoint
CREATE TABLE "estado_lote" (
	"id_lote" uuid NOT NULL,
	"numero" serial NOT NULL,
	"id_usuario" uuid,
	"estado" "estado_lote_enum" NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estado_lote_id_lote_numero_pk" PRIMARY KEY("id_lote","numero")
);
--> statement-breakpoint
CREATE TABLE "estado_receta" (
	"id_receta" uuid NOT NULL,
	"numero" serial NOT NULL,
	"id_usuario" uuid,
	"estado" "estado_receta_enum" NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "estado_receta_id_receta_numero_pk" PRIMARY KEY("id_receta","numero")
);
--> statement-breakpoint
CREATE TABLE "lote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_hospital" uuid NOT NULL,
	"id_farmaco" uuid NOT NULL,
	"fecha_fabricacion" timestamp with time zone,
	"fecha_vencimiento" timestamp with time zone,
	"cantidad" integer NOT NULL,
	"cantidad_disponible" integer DEFAULT 0 NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lote_cantidad_coherente_check" CHECK ("lote"."cantidad_disponible" >= 0 AND "lote"."cantidad_disponible" <= "lote"."cantidad")
);
--> statement-breakpoint
CREATE TABLE "receta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_paciente" uuid NOT NULL,
	"id_persona" uuid NOT NULL,
	"id_farmaco" uuid NOT NULL,
	"id_hospital" uuid NOT NULL,
	"unidades" integer,
	"dosis" varchar(100),
	"descripcion" text,
	"fecha_vencimiento" date,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "retiro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_lote" uuid,
	"id_receta" uuid,
	"numero_estado_receta" integer,
	"cantidad" integer NOT NULL,
	"fecha_retiro" date NOT NULL,
	"observacion" text,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "retiro_estado_receta_paridad_check" CHECK (("retiro"."id_receta" IS NULL) = ("retiro"."numero_estado_receta" IS NULL)),
	CONSTRAINT "retiro_cantidad_positiva_check" CHECK ("retiro"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "estado_lote" ADD CONSTRAINT "estado_lote_id_lote_lote_id_fk" FOREIGN KEY ("id_lote") REFERENCES "public"."lote"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_lote" ADD CONSTRAINT "estado_lote_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_receta" ADD CONSTRAINT "estado_receta_id_receta_receta_id_fk" FOREIGN KEY ("id_receta") REFERENCES "public"."receta"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_receta" ADD CONSTRAINT "estado_receta_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lote" ADD CONSTRAINT "lote_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lote" ADD CONSTRAINT "lote_id_farmaco_farmaco_id_fk" FOREIGN KEY ("id_farmaco") REFERENCES "public"."farmaco"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receta" ADD CONSTRAINT "receta_id_paciente_paciente_id_persona_fk" FOREIGN KEY ("id_paciente") REFERENCES "public"."paciente"("id_persona") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receta" ADD CONSTRAINT "receta_id_persona_medico_id_persona_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."medico"("id_persona") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receta" ADD CONSTRAINT "receta_id_farmaco_farmaco_id_fk" FOREIGN KEY ("id_farmaco") REFERENCES "public"."farmaco"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receta" ADD CONSTRAINT "receta_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retiro" ADD CONSTRAINT "retiro_id_lote_lote_id_fk" FOREIGN KEY ("id_lote") REFERENCES "public"."lote"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retiro" ADD CONSTRAINT "retiro_estado_receta_fk" FOREIGN KEY ("id_receta","numero_estado_receta") REFERENCES "public"."estado_receta"("id_receta","numero") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "estado_lote_lote_numero_idx" ON "estado_lote" USING btree ("id_lote","numero");--> statement-breakpoint
CREATE INDEX "estado_receta_receta_numero_idx" ON "estado_receta" USING btree ("id_receta","numero");--> statement-breakpoint
CREATE INDEX "lote_hospital_farmaco_idx" ON "lote" USING btree ("id_hospital","id_farmaco");--> statement-breakpoint
CREATE INDEX "receta_paciente_idx" ON "receta" USING btree ("id_paciente");--> statement-breakpoint
CREATE INDEX "receta_hospital_farmaco_idx" ON "receta" USING btree ("id_hospital","id_farmaco");--> statement-breakpoint
CREATE INDEX "retiro_lote_idx" ON "retiro" USING btree ("id_lote");