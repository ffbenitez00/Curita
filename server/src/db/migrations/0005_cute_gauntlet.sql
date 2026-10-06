CREATE TABLE "condicion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"tipo" varchar(100),
	"descripcion" text,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contraindicado_con" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_farmaco" uuid NOT NULL,
	"id_farmaco_relacionado" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contraindicado_con_distintos_check" CHECK ("contraindicado_con"."id_farmaco" <> "contraindicado_con"."id_farmaco_relacionado")
);
--> statement-breakpoint
CREATE TABLE "contraindicado_en" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_farmaco" uuid NOT NULL,
	"id_condicion" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "excipiente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre_generico" varchar(100) NOT NULL,
	"nombre_quimico" varchar(100),
	"descripcion" text,
	"observaciones" text,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "farmaco" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre_comercial" text NOT NULL,
	"descripcion" text,
	"presentacion" varchar(100),
	"cantidad" integer,
	"unidad" varchar(20),
	"laboratorio" text,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "farmaco_ex" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_farmaco" uuid NOT NULL,
	"id_excipiente" uuid NOT NULL,
	"cantidad" integer,
	"unidad" varchar(20),
	"funcion" varchar(100),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "farmaco_pa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_farmaco" uuid NOT NULL,
	"id_principio_activo" uuid NOT NULL,
	"cantidad" integer,
	"unidad" varchar(20),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "principio_activo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo_atc" varchar(20),
	"nombre_generico" varchar(100) NOT NULL,
	"nombre_quimico" varchar(100),
	"descripcion" text,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contraindicado_con" ADD CONSTRAINT "contraindicado_con_id_farmaco_farmaco_id_fk" FOREIGN KEY ("id_farmaco") REFERENCES "public"."farmaco"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contraindicado_con" ADD CONSTRAINT "contraindicado_con_id_farmaco_relacionado_farmaco_id_fk" FOREIGN KEY ("id_farmaco_relacionado") REFERENCES "public"."farmaco"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contraindicado_en" ADD CONSTRAINT "contraindicado_en_id_farmaco_farmaco_id_fk" FOREIGN KEY ("id_farmaco") REFERENCES "public"."farmaco"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contraindicado_en" ADD CONSTRAINT "contraindicado_en_id_condicion_condicion_id_fk" FOREIGN KEY ("id_condicion") REFERENCES "public"."condicion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farmaco_ex" ADD CONSTRAINT "farmaco_ex_id_farmaco_farmaco_id_fk" FOREIGN KEY ("id_farmaco") REFERENCES "public"."farmaco"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farmaco_ex" ADD CONSTRAINT "farmaco_ex_id_excipiente_excipiente_id_fk" FOREIGN KEY ("id_excipiente") REFERENCES "public"."excipiente"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farmaco_pa" ADD CONSTRAINT "farmaco_pa_id_farmaco_farmaco_id_fk" FOREIGN KEY ("id_farmaco") REFERENCES "public"."farmaco"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farmaco_pa" ADD CONSTRAINT "farmaco_pa_id_principio_activo_principio_activo_id_fk" FOREIGN KEY ("id_principio_activo") REFERENCES "public"."principio_activo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "condicion_nombre_activo_idx" ON "condicion" USING btree ("nombre") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "contraindicado_con_asignacion_activa_idx" ON "contraindicado_con" USING btree ("id_farmaco","id_farmaco_relacionado") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "contraindicado_en_asignacion_activa_idx" ON "contraindicado_en" USING btree ("id_farmaco","id_condicion") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "farmaco_ex_asignacion_activa_idx" ON "farmaco_ex" USING btree ("id_farmaco","id_excipiente") WHERE "fecha_baja" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "farmaco_pa_asignacion_activa_idx" ON "farmaco_pa" USING btree ("id_farmaco","id_principio_activo") WHERE "fecha_baja" IS NULL;