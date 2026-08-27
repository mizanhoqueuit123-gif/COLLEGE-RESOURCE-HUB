CREATE OR REPLACE FUNCTION prune_iot_telemetry_on_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM iot_telemetry
  WHERE project_id = NEW.project_id
    AND created_at < NOW() - INTERVAL '24 hours';
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS iot_telemetry_prune_on_insert ON iot_telemetry;
--> statement-breakpoint
CREATE TRIGGER iot_telemetry_prune_on_insert
BEFORE INSERT ON iot_telemetry
FOR EACH ROW
EXECUTE FUNCTION prune_iot_telemetry_on_insert();
