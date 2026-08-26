CREATE TABLE "resource_helpful_votes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"resource_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "resource_helpful_votes" ADD CONSTRAINT "resource_helpful_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_helpful_votes" ADD CONSTRAINT "resource_helpful_votes_resource_id_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."resources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "resource_helpful_votes_user_resource_uq" ON "resource_helpful_votes" USING btree ("user_id","resource_id");--> statement-breakpoint
CREATE INDEX "resource_helpful_votes_resource_idx" ON "resource_helpful_votes" USING btree ("resource_id");