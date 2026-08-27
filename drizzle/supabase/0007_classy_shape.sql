CREATE TABLE "iot_actuators" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"actuator_key" varchar(64) NOT NULL,
	"desired_state" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "iot_projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer NOT NULL,
	"name" varchar(120) NOT NULL,
	"slug" varchar(150) NOT NULL,
	"description" text,
	"api_key_hash" varchar(128) NOT NULL,
	"api_key_prefix" varchar(24) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "iot_telemetry" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"metric" varchar(64) NOT NULL,
	"value" double precision NOT NULL,
	"unit" varchar(24),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "iot_actuators" ADD CONSTRAINT "iot_actuators_project_id_iot_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."iot_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iot_projects" ADD CONSTRAINT "iot_projects_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iot_telemetry" ADD CONSTRAINT "iot_telemetry_project_id_iot_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."iot_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "iot_actuators_project_key_uq" ON "iot_actuators" USING btree ("project_id","actuator_key");--> statement-breakpoint
CREATE INDEX "iot_actuators_project_idx" ON "iot_actuators" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "iot_projects_slug_uq" ON "iot_projects" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "iot_projects_api_key_hash_uq" ON "iot_projects" USING btree ("api_key_hash");--> statement-breakpoint
CREATE INDEX "iot_projects_owner_idx" ON "iot_projects" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "iot_projects_api_key_prefix_idx" ON "iot_projects" USING btree ("api_key_prefix");--> statement-breakpoint
CREATE INDEX "iot_telemetry_project_time_idx" ON "iot_telemetry" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE INDEX "iot_telemetry_retention_idx" ON "iot_telemetry" USING btree ("created_at");