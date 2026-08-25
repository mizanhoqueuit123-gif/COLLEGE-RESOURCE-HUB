ALTER TABLE "resources" ADD COLUMN "subject_name" varchar(200);
--> statement-breakpoint
UPDATE "resources" AS r SET "subject_name" = s."name" FROM "subjects" AS s WHERE r."subject_id" = s."id";
--> statement-breakpoint
ALTER TABLE "resources" ALTER COLUMN "subject_name" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "resources" ALTER COLUMN "subject_id" DROP NOT NULL;
--> statement-breakpoint
CREATE INDEX "resources_subject_name_idx" ON "resources" USING btree ("subject_name");
