ALTER TABLE "turno" ADD COLUMN "id_consultorio" uuid;--> statement-breakpoint
UPDATE "turno" AS t
SET "id_consultorio" = (
  SELECT et."id_consultorio"
  FROM "estado_turno" AS et
  WHERE et."id_turno" = t."id"
  ORDER BY et."numero" DESC
  LIMIT 1
)
WHERE t."id_consultorio" IS NULL;--> statement-breakpoint
ALTER TABLE "turno" ADD CONSTRAINT "turno_id_consultorio_consultorio_id_fk" FOREIGN KEY ("id_consultorio") REFERENCES "public"."consultorio"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "turno_hospital_consultorio_fecha_idx" ON "turno" USING btree ("id_hospital","id_consultorio","fecha");--> statement-breakpoint
ALTER TABLE "estado_turno" DROP CONSTRAINT "estado_turno_id_consultorio_consultorio_id_fk";--> statement-breakpoint
ALTER TABLE "estado_turno" DROP COLUMN "id_consultorio";
