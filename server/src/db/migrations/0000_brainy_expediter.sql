CREATE TYPE "public"."sexo" AS ENUM('Masculino', 'Femenino', 'Otro');--> statement-breakpoint
CREATE TABLE "hospital" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"cuit" varchar(13) NOT NULL,
	"telefono" varchar(20),
	"email" varchar(255),
	"direccion" varchar(255),
	"ciudad" varchar(100),
	"provincia" varchar(100),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hospital_nombre_unique" UNIQUE("nombre"),
	CONSTRAINT "hospital_cuit_unique" UNIQUE("cuit")
);
--> statement-breakpoint
CREATE TABLE "paciente" (
	"id_persona" uuid PRIMARY KEY NOT NULL,
	"obra_social" varchar(100),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permiso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"descripcion" varchar(255),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "permiso_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "permiso_rol" (
	"id_permiso" uuid NOT NULL,
	"id_rol" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "permiso_rol_id_permiso_id_rol_pk" PRIMARY KEY("id_permiso","id_rol")
);
--> statement-breakpoint
CREATE TABLE "persona" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(100) NOT NULL,
	"apellido" varchar(100) NOT NULL,
	"numero_documento" bigint NOT NULL,
	"fecha_nacimiento" date,
	"sexo" "sexo" NOT NULL,
	"telefono" varchar(20),
	"email" varchar(255),
	"domicilio" varchar(255),
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "persona_numero_documento_unique" UNIQUE("numero_documento")
);
--> statement-breakpoint
CREATE TABLE "rol" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(50) NOT NULL,
	"descripcion" varchar(255),
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rol_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_persona" uuid NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_id_persona_unique" UNIQUE("id_persona")
);
--> statement-breakpoint
CREATE TABLE "usuario_permiso" (
	"id_usuario" uuid NOT NULL,
	"id_permiso" uuid NOT NULL,
	"id_hospital" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_permiso_id_usuario_id_permiso_id_hospital_pk" PRIMARY KEY("id_usuario","id_permiso","id_hospital")
);
--> statement-breakpoint
CREATE TABLE "usuario_rol" (
	"id_usuario" uuid NOT NULL,
	"id_rol" uuid NOT NULL,
	"id_hospital" uuid NOT NULL,
	"fecha_baja" timestamp with time zone,
	"fecha_alta" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_actualizacion" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_rol_id_usuario_id_rol_id_hospital_pk" PRIMARY KEY("id_usuario","id_rol","id_hospital")
);
--> statement-breakpoint
ALTER TABLE "paciente" ADD CONSTRAINT "paciente_id_persona_persona_id_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."persona"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permiso_rol" ADD CONSTRAINT "permiso_rol_id_permiso_permiso_id_fk" FOREIGN KEY ("id_permiso") REFERENCES "public"."permiso"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permiso_rol" ADD CONSTRAINT "permiso_rol_id_rol_rol_id_fk" FOREIGN KEY ("id_rol") REFERENCES "public"."rol"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_id_persona_persona_id_fk" FOREIGN KEY ("id_persona") REFERENCES "public"."persona"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_permiso" ADD CONSTRAINT "usuario_permiso_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_permiso" ADD CONSTRAINT "usuario_permiso_id_permiso_permiso_id_fk" FOREIGN KEY ("id_permiso") REFERENCES "public"."permiso"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_permiso" ADD CONSTRAINT "usuario_permiso_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_rol_rol_id_fk" FOREIGN KEY ("id_rol") REFERENCES "public"."rol"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_hospital_hospital_id_fk" FOREIGN KEY ("id_hospital") REFERENCES "public"."hospital"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "hospital_email_lower_idx" ON "hospital" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "persona_email_lower_idx" ON "persona" USING btree (lower("email"));