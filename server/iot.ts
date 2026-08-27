import { createHash, randomBytes } from "node:crypto";
import { nanoid } from "nanoid";
import { writeAuditLog } from "./db";
import { getSupabaseSql } from "./supabase";

export type TelemetryReading = { metric: string; value: number; unit?: string };
type CreatedIotProject = { id: number; name: string; slug: string; description: string | null; apiKeyPrefix: string; createdAt: Date | string; apiKey: string };
const keyHash = (key: string) => createHash("sha256").update(key).digest("hex");
const cleanKey = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/(^-|-$)/g, "");
const cleanMetric = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9 _.-]+/g, "").slice(0, 64);

async function requireOwnedProject(ownerId: number, projectId: number) {
  const [project] = await getSupabaseSql()<Array<{ id: number; name: string }>>`SELECT id,name FROM iot_projects WHERE id=${projectId} AND owner_id=${ownerId} AND is_active=true LIMIT 1`;
  if (!project) throw new Error("IoT project not found or you do not have access.");
  return project;
}

async function requireApiProject(apiKey: string) {
  if (!/^uit_iot_[A-Za-z0-9_-]{24,}$/.test(apiKey)) throw new Error("Invalid IoT project API key.");
  const [project] = await getSupabaseSql()<Array<{ id: number; name: string }>>`SELECT id,name FROM iot_projects WHERE api_key_hash=${keyHash(apiKey)} AND is_active=true LIMIT 1`;
  if (!project) throw new Error("Invalid or inactive IoT project API key.");
  return project;
}

export async function createIotProject(ownerId: number, input: { name: string; description?: string }): Promise<CreatedIotProject> {
  const apiKey = `uit_iot_${randomBytes(24).toString("base64url")}`;
  const name = input.name.trim().replace(/\s+/g, " ");
  const slug = `${cleanKey(name) || "iot-project"}-${nanoid(8).toLowerCase()}`;
  const rows = await getSupabaseSql()<Array<Omit<CreatedIotProject, "apiKey">>>`INSERT INTO iot_projects (owner_id,name,slug,description,api_key_hash,api_key_prefix) VALUES (${ownerId},${name},${slug},${input.description?.trim() || null},${keyHash(apiKey)},${apiKey.slice(0, 20)}) RETURNING id,name,slug,description,api_key_prefix AS "apiKeyPrefix",created_at AS "createdAt"`;
  await writeAuditLog(ownerId, "iot_project.created", "iot_project", String(rows[0].id), { name, apiKeyPrefix: apiKey.slice(0, 20) });
  return { ...rows[0], apiKey };
}

export async function listIotProjects(ownerId: number) {
  return getSupabaseSql()`SELECT p.id,p.name,p.slug,p.description,p.api_key_prefix AS "apiKeyPrefix",p.is_active AS "isActive",p.created_at AS "createdAt",(SELECT COUNT(*)::int FROM iot_telemetry t WHERE t.project_id=p.id AND t.created_at >= NOW() - INTERVAL '24 hours') AS "telemetryCount",(SELECT MAX(t.created_at) FROM iot_telemetry t WHERE t.project_id=p.id) AS "lastTelemetryAt",(SELECT COUNT(*)::int FROM iot_actuators a WHERE a.project_id=p.id) AS "actuatorCount" FROM iot_projects p WHERE p.owner_id=${ownerId} AND p.is_active=true ORDER BY p.created_at DESC`;
}

export async function getIotProjectDashboard(ownerId: number, projectId: number) {
  const project = await requireOwnedProject(ownerId, projectId);
  const sql = getSupabaseSql();
  const [latest, telemetry, actuators] = await Promise.all([
    sql`SELECT DISTINCT ON (metric) metric,value,unit,created_at AS "recordedAt" FROM iot_telemetry WHERE project_id=${projectId} AND created_at >= NOW() - INTERVAL '24 hours' ORDER BY metric,created_at DESC`,
    sql`SELECT metric,value,unit,created_at AS "recordedAt" FROM (SELECT metric,value,unit,created_at FROM iot_telemetry WHERE project_id=${projectId} AND created_at >= NOW() - INTERVAL '24 hours' ORDER BY created_at DESC LIMIT 600) recent ORDER BY created_at ASC`,
    sql`SELECT id,name,actuator_key AS "actuatorKey",desired_state AS "desiredState",updated_at AS "updatedAt" FROM iot_actuators WHERE project_id=${projectId} ORDER BY name`,
  ]);
  return { project, latest, telemetry, actuators };
}

export async function addIotActuator(ownerId: number, projectId: number, input: { name: string; actuatorKey: string }) {
  await requireOwnedProject(ownerId, projectId);
  const actuatorKey = cleanKey(input.actuatorKey);
  if (!actuatorKey) throw new Error("An actuator key is required.");
  const rows = await getSupabaseSql()`INSERT INTO iot_actuators (project_id,name,actuator_key) VALUES (${projectId},${input.name.trim()},${actuatorKey}) RETURNING id,name,actuator_key AS "actuatorKey",desired_state AS "desiredState",updated_at AS "updatedAt"`;
  await writeAuditLog(ownerId, "iot_actuator.created", "iot_actuator", String(rows[0].id), { projectId, actuatorKey });
  return rows[0];
}

export async function setIotActuatorState(ownerId: number, actuatorId: number, desiredState: boolean) {
  const rows = await getSupabaseSql()`UPDATE iot_actuators a SET desired_state=${desiredState},updated_at=NOW() FROM iot_projects p WHERE a.id=${actuatorId} AND a.project_id=p.id AND p.owner_id=${ownerId} AND p.is_active=true RETURNING a.id,a.name,a.actuator_key AS "actuatorKey",a.desired_state AS "desiredState",a.updated_at AS "updatedAt"`;
  if (!rows[0]) throw new Error("Actuator not found or you do not have access.");
  await writeAuditLog(ownerId, "iot_actuator.state_updated", "iot_actuator", String(actuatorId), { desiredState });
  return rows[0];
}

export async function recordIotTelemetry(apiKey: string, readings: TelemetryReading[]) {
  const project = await requireApiProject(apiKey);
  const sanitized = readings.map(reading => ({ metric: cleanMetric(reading.metric), value: reading.value, unit: reading.unit?.trim().slice(0, 24) || null })).filter(reading => reading.metric.length > 0 && Number.isFinite(reading.value));
  if (!sanitized.length) throw new Error("At least one valid telemetry reading is required.");
  const sql = getSupabaseSql();
  await sql.begin(async tx => {
    await tx`DELETE FROM iot_telemetry WHERE project_id=${project.id} AND created_at < NOW() - INTERVAL '24 hours'`;
    for (const reading of sanitized) await tx`INSERT INTO iot_telemetry (project_id,metric,value,unit) VALUES (${project.id},${reading.metric},${reading.value},${reading.unit})`;
  });
  return { projectId: project.id, accepted: sanitized.length, retainedForHours: 24 };
}

export async function getIotActuatorCommands(apiKey: string) {
  const project = await requireApiProject(apiKey);
  const actuators = await getSupabaseSql()`SELECT actuator_key AS "actuatorKey",desired_state AS "desiredState",updated_at AS "updatedAt" FROM iot_actuators WHERE project_id=${project.id} ORDER BY actuator_key`;
  return { project: project.name, actuators };
}

export async function pruneExpiredIotTelemetry() {
  const removed = await getSupabaseSql()<Array<{ id: number }>>`DELETE FROM iot_telemetry WHERE created_at < NOW() - INTERVAL '24 hours' RETURNING id`;
  return { removed: removed.length, retainedForHours: 24 };
}

export async function getIotCleanupTaskUid() { const [row] = await getSupabaseSql()<Array<{ value: string }>>`SELECT value FROM settings WHERE key='iot_telemetry_cleanup_task_uid' LIMIT 1`; return row?.value; }
export async function setIotCleanupTaskUid(taskUid: string) { await getSupabaseSql()`INSERT INTO settings (key,value) VALUES ('iot_telemetry_cleanup_task_uid',${taskUid}) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`; }
