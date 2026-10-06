ALTER TABLE "usuario" ADD COLUMN "must_change_password" boolean DEFAULT true NOT NULL;--> statement-breakpoint
INSERT INTO "rol" ("nombre", "descripcion") VALUES
  ('FARMACEUTA', 'Gestion de farmacia, dispensacion y stock')
ON CONFLICT ("nombre") DO NOTHING;