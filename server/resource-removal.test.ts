import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getPublicResourceBySlug, listApprovedResourcesForManagement, listPendingResources, removeResource, reviewResource } from "./db";
import { getSupabaseSql } from "./supabase";

describe("managed resource removal", () => {
  it("removes pending and approved fixtures from management and public discovery while retaining an audit record", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 12);
    const resourceIds: number[] = [];

    try {
      const [owner] = await sql<Array<{ id: number }>>`SELECT id FROM users WHERE institution_role='super_admin' ORDER BY id LIMIT 1`;
      const [branch] = await sql<Array<{ id: number }>>`SELECT id FROM branches WHERE is_active=true ORDER BY display_order LIMIT 1`;
      const [studyYear] = await sql<Array<{ id: number }>>`SELECT id FROM study_years WHERE is_active=true ORDER BY display_order LIMIT 1`;
      const [semester] = await sql<Array<{ id: number }>>`SELECT id FROM semesters WHERE is_active=true ORDER BY display_order LIMIT 1`;
      const [resourceType] = await sql<Array<{ id: number }>>`SELECT id FROM resource_types WHERE is_active=true ORDER BY display_order LIMIT 1`;
      expect(owner?.id).toBeTruthy();
      expect(branch?.id).toBeTruthy();
      expect(studyYear?.id).toBeTruthy();
      expect(semester?.id).toBeTruthy();
      expect(resourceType?.id).toBeTruthy();

      const createFixture = async (status: "pending" | "approved") => {
        const slug = `removal-${status}-${token}`;
        const rows = await sql<Array<{ id: number }>>`
          INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by)
          VALUES (${`Removal verification ${status} ${token}`},${slug},${null},${`Removal Subject ${token}`},${branch!.id},${studyYear!.id},${semester!.id},${resourceType!.id},'2025-26','external:https://drive.google.com/file/d/removal-verification/view','External removal verification resource',0,'text/uri-list','pending','private',${owner!.id})
          RETURNING id
        `;
        const id = rows[0]!.id;
        resourceIds.push(id);
        if (status === "approved") await reviewResource(owner!.id, id, "approved");
        return { id, slug };
      };

      const pending = await createFixture("pending");
      expect((await listPendingResources()).some(resource => resource.id === pending.id)).toBe(true);
      await expect(removeResource(owner!.id, pending.id)).resolves.toMatchObject({ id: pending.id, status: "pending" });
      expect((await listPendingResources()).some(resource => resource.id === pending.id)).toBe(false);

      const approved = await createFixture("approved");
      expect((await listApprovedResourcesForManagement()).some(resource => resource.id === approved.id)).toBe(true);
      expect(await getPublicResourceBySlug(approved.slug)).toBeTruthy();
      await expect(removeResource(owner!.id, approved.id)).resolves.toMatchObject({ id: approved.id, status: "approved" });
      expect((await listApprovedResourcesForManagement()).some(resource => resource.id === approved.id)).toBe(false);
      expect(await getPublicResourceBySlug(approved.slug)).toBeUndefined();

      const audits = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM audit_logs WHERE action='resource.removed' AND entity_type='resource' AND entity_id IN (${String(pending.id)},${String(approved.id)})`;
      expect(audits[0]?.count).toBe(2);
    } finally {
      for (const resourceId of resourceIds) {
        await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(resourceId)}`;
        await sql`DELETE FROM resources WHERE id=${resourceId}`;
      }
    }
  }, 15_000);
});
