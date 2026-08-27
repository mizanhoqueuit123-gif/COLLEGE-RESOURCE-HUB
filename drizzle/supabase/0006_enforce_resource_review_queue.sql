CREATE OR REPLACE FUNCTION enforce_new_resource_pending()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.status := 'pending';
  NEW.visibility := 'private';
  NEW.reviewed_by := NULL;
  NEW.reviewed_at := NULL;
  NEW.rejection_reason := NULL;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS resources_force_pending_on_insert ON resources;
--> statement-breakpoint
CREATE TRIGGER resources_force_pending_on_insert
BEFORE INSERT ON resources
FOR EACH ROW
EXECUTE FUNCTION enforce_new_resource_pending();
