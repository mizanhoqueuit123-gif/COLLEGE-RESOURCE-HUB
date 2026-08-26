import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createMaterialRequest } from "./db";
import { getSupabaseSql } from "./supabase";

let verificationUserId: number | undefined;
async function cleanupVerificationUsers() { const sql = getSupabaseSql(); await sql`DELETE FROM audit_logs WHERE actor_id IN (SELECT id FROM users WHERE open_id LIKE 'request-check-%')`; await sql`DELETE FROM users WHERE open_id LIKE 'request-check-%'`; }
beforeEach(cleanupVerificationUsers);
afterEach(async () => { if (verificationUserId) { const sql = getSupabaseSql(); await sql`DELETE FROM audit_logs WHERE actor_id=${verificationUserId}`; await sql`DELETE FROM users WHERE id=${verificationUserId}`; } verificationUserId = undefined; });

describe("material requests", () => {
  it("stores an authenticated request with validated academic context and cleans it up with its requester", async () => {
    const sql = getSupabaseSql(); const [branch] = await sql<Array<{ id: number }>>`SELECT id FROM branches WHERE is_active=true ORDER BY id LIMIT 1`; const [year] = await sql<Array<{ id: number }>>`SELECT id FROM study_years WHERE is_active=true ORDER BY id LIMIT 1`; const [semester] = await sql<Array<{ id: number }>>`SELECT id FROM semesters WHERE is_active=true ORDER BY id LIMIT 1`;
    const token = `request-check-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; const [user] = await sql<Array<{ id: number }>>`INSERT INTO users (open_id,name,email,login_method,role,institution_role,last_signed_in,profile_completed) VALUES (${token},'Request verification',${`${token}@example.invalid`},'test','user','student',NOW(),true) RETURNING id`; verificationUserId = user!.id;
    const created = await createMaterialRequest(verificationUserId, { title: "Control Systems practice material", subjectName: "Control Systems", branchId: branch!.id, studyYearId: year!.id, semesterId: semester!.id, details: "Need unit-wise practice material." });
    expect(created).toMatchObject({ title: "Control Systems practice material", subjectName: "Control Systems", status: "open" });
    const [stored] = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM material_requests WHERE id=${created.id} AND requested_by=${verificationUserId}`; expect(Number(stored?.count)).toBe(1);
  }, 15_000);
});
