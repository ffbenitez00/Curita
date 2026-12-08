-- El GTIN es obligatorio, pero una base ya sembrada tiene filas sin el valor.
-- Se agrega nullable, se backfillea con un rango provisional y recien despues
-- se endurece. `db:seed` reemplaza esos valores por los GTIN del seed (plan 027).
ALTER TABLE "farmaco" ADD COLUMN "gtin" varchar(14);--> statement-breakpoint
UPDATE "farmaco" SET "gtin" = "backfill"."gtin" FROM (
  SELECT "id", lpad((77990000000000 + row_number() OVER (ORDER BY "id"))::text, 14, '0') AS "gtin"
  FROM "farmaco"
) AS "backfill" WHERE "farmaco"."id" = "backfill"."id";--> statement-breakpoint
ALTER TABLE "farmaco" ALTER COLUMN "gtin" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "farmaco_gtin_uidx" ON "farmaco" USING btree ("gtin");--> statement-breakpoint
ALTER TABLE "farmaco" ADD CONSTRAINT "farmaco_gtin_formato_check" CHECK ("farmaco"."gtin" ~ '^[0-9]{14}$');
