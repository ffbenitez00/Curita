ALTER TABLE "hospital" ADD COLUMN "logo_token" varchar(64);--> statement-breakpoint
ALTER TABLE "hospital" ADD CONSTRAINT "hospital_logo_token_unique" UNIQUE("logo_token");