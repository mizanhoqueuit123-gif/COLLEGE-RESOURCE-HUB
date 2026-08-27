import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getAcademicTaxonomy, listPublicResources, reviewResource } from "./db";
import { getSupabaseSql } from "./supabase";

describe("approved resource subject filters", () => {
  it("publishes a typed subject into public taxonomy and removes it when the resource is no longer public", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 12);
    const subjectName = `Dynamic Subject ${token}`;
    let resourceId: number | undefined;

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

      const rows = await sql<Array<{ id: number }>>`
        INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by)
        VALUES (${`Dynamic filter verification ${token}`},${`dynamic-filter-${token}`},${null},${subjectName},${branch!.id},${studyYear!.id},${semester!.id},${resourceType!.id},'2025-26','external:https://drive.google.com/file/d/dynamic-filter-verification/view','External verification resource',0,'text/uri-list','pending','private',${owner!.id})
        RETURNING id
      `;
      resourceId = rows[0]?.id;
      expect(resourceId).toBeTruthy();
      await reviewResource(owner!.id, resourceId!, "approved");

      const publishedTaxonomy = await getAcademicTaxonomy();
      expect(publishedTaxonomy.approvedSubjects.map(subject => subject.name)).toContain(subjectName);
      const filtered = await listPublicResources({ subjectName: subjectName.toLowerCase(), limit: 12 });
      expect(filtered.some(resource => resource.id === resourceId && resource.subjectName === subjectName)).toBe(true);

      await sql`UPDATE resources SET status='pending', visibility='private' WHERE id=${resourceId}`;
      const unpublishedTaxonomy = await getAcademicTaxonomy();
      expect(unpublishedTaxonomy.approvedSubjects.map(subject => subject.name)).not.toContain(subjectName);
    } finally {
      if (resourceId) {
        await sql`DELETE FROM resource_events WHERE resource_id=${resourceId}`;
        await sql`DELETE FROM bookmarks WHERE resource_id=${resourceId}`;
        await sql`DELETE FROM reports WHERE resource_id=${resourceId}`;
        await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(resourceId)}`;
        await sql`DELETE FROM resources WHERE id=${resourceId}`;
      }
    }
  }, 15_000);
});
