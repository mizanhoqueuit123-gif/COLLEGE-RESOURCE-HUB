ALTER TYPE "public"."institution_role" ADD VALUE IF NOT EXISTS 'local_admin' BEFORE 'super_admin';--> statement-breakpoint
ALTER TYPE "public"."institution_role" ADD VALUE IF NOT EXISTS 'contributor' BEFORE 'super_admin';
