import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getPublicResourceDownload, getRequireLoginForDownloads, reviewResource, updateRequireLoginForDownloads } from "./db";
import { getSupabaseSql } from "./supabase";

describe("Require Login for Downloads policy", () => {
  it("defaults safely to login-required, records the Super Admin update, and only releases approved public guest downloads when disabled", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 12);
    let resourceId: number | undefined;
    const originalSetting = await sql<Array<{ value: string }>>`SELECT value FROM settings WHERE key='require_login_for_downloads' LIMIT 1`;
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

      await sql`DELETE FROM settings WHERE key='require_login_for_downloads'`;
      expect(await getRequireLoginForDownloads()).toBe(true);

      const rows = await sql<Array<{ id: number }>>`
        INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by)
        VALUES (${`Guest download verification ${token}`},${`guest-download-${token}`},${null},${`Policy Subject ${token}`},${branch!.id},${studyYear!.id},${semester!.id},${resourceType!.id},'2025-26','external:https://drive.google.com/file/d/policy-test/view','External Google Drive resource',0,'text/uri-list','pending','private',${owner!.id})
        RETURNING id
      `;
      resourceId = rows[0]?.id;
      expect(resourceId).toBeTruthy();
      await reviewResource(owner!.id, resourceId!, "approved");

      await expect(getPublicResourceDownload(resourceId!)).rejects.toThrow("Login is required");
      await updateRequireLoginForDownloads(owner!.id, false);
      expect(await getRequireLoginForDownloads()).toBe(false);
      const download = await getPublicResourceDownload(resourceId!);
      expect(download.url).toContain("drive.google.com");
      const [event] = await sql<Array<{ userId: number | null }>>`SELECT user_id AS "userId" FROM resource_events WHERE resource_id=${resourceId} AND event_type='download' ORDER BY id DESC LIMIT 1`;
      expect(event?.userId).toBeNull();
      const [audit] = await sql<Array<{ detail: { requireLogin?: boolean } }>>`SELECT detail FROM audit_logs WHERE actor_id=${owner!.id} AND action='settings.download_login_policy_updated' ORDER BY id DESC LIMIT 1`;
      expect(JSON.parse(String(audit?.detail))).toMatchObject({ requireLogin: false });

      await updateRequireLoginForDownloads(owner!.id, true);
      expect(await getRequireLoginForDownloads()).toBe(true);
      await expect(getPublicResourceDownload(resourceId!)).rejects.toThrow("Login is required");
    } finally {
      if (resourceId) {
        await sql`DELETE FROM resource_events WHERE resource_id=${resourceId}`;
        await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(resourceId)}`;
        await sql`DELETE FROM resources WHERE id=${resourceId}`;
      }
      if (originalSetting[0]) await sql`INSERT INTO settings (key,value) VALUES ('require_login_for_downloads',${originalSetting[0].value}) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`;
      else await sql`DELETE FROM settings WHERE key='require_login_for_downloads'`;
    }
  }, 20_000);
});
