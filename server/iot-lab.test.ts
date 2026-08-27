import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { addIotActuator, createIotProject, getIotActuatorCommands, getIotProjectDashboard, pruneExpiredIotTelemetry, recordIotTelemetry, setIotActuatorState } from "./iot";
import { getSupabaseSql } from "./supabase";

const sql = getSupabaseSql();
const projectIds: number[] = [];
const userIds: number[] = [];
afterEach(async () => {
  for (const id of projectIds.splice(0)) { await sql`DELETE FROM audit_logs WHERE (entity_type='iot_project' AND entity_id=${String(id)}) OR (entity_type='iot_actuator' AND detail->>'projectId'=${String(id)})`; await sql`DELETE FROM iot_projects WHERE id=${id}`; }
  for (const id of userIds.splice(0)) { await sql`DELETE FROM audit_logs WHERE actor_id=${id}`; await sql`DELETE FROM users WHERE id=${id}`; }
});

async function testUser(label: string) {
  const suffix = randomUUID().slice(0, 10);
  const [user] = await sql<Array<{ id: number }>>`INSERT INTO users (open_id,name,email,login_method,role,institution_role,last_signed_in,profile_completed) VALUES (${`iot-${label}-${suffix}`},'IoT verification user',${`iot-${label}-${suffix}@example.invalid`},'test','user','student',NOW(),true) RETURNING id`;
  userIds.push(user!.id);
  return user!.id;
}

describe("IoT Lab secure telemetry workflow", () => {
  it("keeps projects owner-scoped, stores only a hash, accepts authenticated hardware telemetry, and enforces rolling retention", async () => {
    const ownerId = await testUser("owner"); const otherUserId = await testUser("other");
    const created = await createIotProject(ownerId, { name: "ESP32 lab station", description: "Telemetry verification" }); projectIds.push(created.id);
    expect(created.apiKey).toMatch(/^uit_iot_/);
    const [persisted] = await sql<Array<{ apiKeyHash: string; apiKeyPrefix: string }>>`SELECT api_key_hash AS "apiKeyHash",api_key_prefix AS "apiKeyPrefix" FROM iot_projects WHERE id=${created.id}`;
    expect(persisted?.apiKeyHash).not.toBe(created.apiKey); expect(persisted?.apiKeyPrefix).toBe(created.apiKeyPrefix);
    await sql`INSERT INTO iot_telemetry (project_id,metric,value,unit,created_at) VALUES (${created.id},'temperature',19,'°C',NOW()-INTERVAL '25 hours')`;
    await expect(recordIotTelemetry(created.apiKey, [{ metric: "temperature", value: 26.4, unit: "°C" }, { metric: "humidity", value: 58.2, unit: "%" }])).resolves.toMatchObject({ projectId: created.id, accepted: 2, retainedForHours: 24 });
    const [expired] = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM iot_telemetry WHERE project_id=${created.id} AND created_at < NOW()-INTERVAL '24 hours'`;
    expect(expired?.count).toBe(0);
    const telemetry = await getIotProjectDashboard(ownerId, created.id); expect(telemetry.latest).toHaveLength(2);
    await expect(getIotProjectDashboard(otherUserId, created.id)).rejects.toThrow("do not have access");
    const actuator = await addIotActuator(ownerId, created.id, { name: "Lab relay", actuatorKey: "relay-1" });
    await setIotActuatorState(ownerId, actuator.id, true);
    await expect(getIotActuatorCommands(created.apiKey)).resolves.toMatchObject({ project: "ESP32 lab station", actuators: [{ actuatorKey: "relay-1", desiredState: true }] });
    await expect(recordIotTelemetry("invalid-key", [{ metric: "temperature", value: 25 }])).rejects.toThrow("Invalid");
  }, 25_000);

  it("removes expired telemetry through the scheduled-cleanup helper", async () => {
    const ownerId = await testUser("cleanup"); const created = await createIotProject(ownerId, { name: "Cleanup station" }); projectIds.push(created.id);
    await sql`INSERT INTO iot_telemetry (project_id,metric,value,created_at) VALUES (${created.id},'voltage',3.3,NOW()-INTERVAL '25 hours')`;
    await expect(pruneExpiredIotTelemetry()).resolves.toMatchObject({ retainedForHours: 24 });
    const [remaining] = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM iot_telemetry WHERE project_id=${created.id}`;
    expect(remaining?.count).toBe(0);
  }, 20_000);
});
