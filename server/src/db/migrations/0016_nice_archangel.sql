ALTER TABLE "lote" ADD COLUMN "codigo_lote" varchar(64);--> statement-breakpoint
UPDATE "lote"
SET "codigo_lote" = 'LOT-' || upper(replace("id"::text, '-', ''))
WHERE "codigo_lote" IS NULL;--> statement-breakpoint
ALTER TABLE "lote" ALTER COLUMN "codigo_lote" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "lote_hospital_codigo_lote_uidx" ON "lote" USING btree ("id_hospital","codigo_lote");