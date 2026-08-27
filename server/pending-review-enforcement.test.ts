import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { reviewResource } from "./db";
import { getSupabaseSql } from "./supabase";

const sql = getSupabaseSql();
const fixtureIds: number[] = [];
const fixtureUserIds: number[] = [];
afterEach(async () => { for (const id of fixtureIds.splice(0)) { await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(id)}`; await sql`DELETE FROM resources WHERE id=${id}`; } for (const id of fixtureUserIds.splice(0)) { await sql`DELETE FROM audit_logs WHERE actor_id=${id}`; await sql`DELETE FROM users WHERE id=${id}`; } });

describe("pending-only resource review workflow", () => {
  it("removes the known signed-fidelity fixture and forces even explicit approved inserts to pending private state", async () => {
    const [remaining] = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM resources WHERE title LIKE 'Signed fidelity verification %'`;
    expect(Number(remaining?.count)).toBe(0);
    const [owner] = await sql<Array<{ id: number }>>`SELECT id FROM users ORDER BY id LIMIT 1`;
    const [branch] = await sql<Array<{ id: number }>>`SELECT id FROM branches WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [year] = await sql<Array<{ id: number }>>`SELECT id FROM study_years WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [semester] = await sql<Array<{ id: number }>>`SELECT id FROM semesters WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [type] = await sql<Array<{ id: number }>>`SELECT id FROM resource_types WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const token = randomUUID().slice(0, 10);
    const [created] = await sql<Array<{ id: number; status: string; visibility: string; reviewedBy: number | null }>>`INSERT INTO resources (title,slug,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by,reviewed_by) VALUES (${`Queue enforcement verification ${token}`},${`queue-enforcement-${token}`},'Queue enforcement subject',${branch!.id},${year!.id},${semester!.id},${type!.id},'2025-26','external:https://drive.google.com/file/d/queue-enforcement/view','Queue enforcement reference',0,'text/uri-list','approved','public',${owner!.id},${owner!.id}) RETURNING id,status,visibility,reviewed_by AS "reviewedBy"`;
    fixtureIds.push(created!.id);
    expect(created).toMatchObject({ status: "pending", visibility: "private", reviewedBy: null });
  }, 15_000);

  it("allows approval only through a Super Admin actor after a resource is already pending", async () => {
    const [superAdmin] = await sql<Array<{ id: number }>>`SELECT id FROM users WHERE institution_role='super_admin' ORDER BY id LIMIT 1`;
    const [branch] = await sql<Array<{ id: number }>>`SELECT id FROM branches WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [year] = await sql<Array<{ id: number }>>`SELECT id FROM study_years WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [semester] = await sql<Array<{ id: number }>>`SELECT id FROM semesters WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [type] = await sql<Array<{ id: number }>>`SELECT id FROM resource_types WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const token = randomUUID().slice(0, 10);
    const [nonAdmin] = await sql<Array<{ id: number }>>`INSERT INTO users (open_id,name,email,login_method,role,institution_role,last_signed_in,profile_completed) VALUES (${`queue-boundary-${token}`},'Queue boundary verification',${`queue-boundary-${token}@example.invalid`},'test','user','student',NOW(),true) RETURNING id`;
    fixtureUserIds.push(nonAdmin!.id);
    const [created] = await sql<Array<{ id: number }>>`INSERT INTO resources (title,slug,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,uploaded_by) VALUES (${`Manual review verification ${token}`},${`manual-review-${token}`},'Review boundary subject',${branch!.id},${year!.id},${semester!.id},${type!.id},'2025-26','external:https://drive.google.com/file/d/manual-review/view','Manual review reference',0,'text/uri-list',${superAdmin!.id}) RETURNING id`;
    fixtureIds.push(created!.id);
    expect(await sql<Array<{ status: string; visibility: string }>>`SELECT status,visibility FROM resources WHERE id=${created!.id}`).toEqual([{ status: "pending", visibility: "private" }]);
    await expect(reviewResource(nonAdmin!.id, created!.id, "approved")).rejects.toThrow("Only the Super Admin");
    await expect(reviewResource(superAdmin!.id, created!.id, "approved")).resolves.toBeUndefined();
  }, 15_000);
});
