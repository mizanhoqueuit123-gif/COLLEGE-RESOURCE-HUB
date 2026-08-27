import { createHash, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getSignedResourceDownload, reviewResource } from "./db";
import { createPendingResourceUploadSlot, verifyPendingResourceUpload } from "./resourceStorage";
import { getSupabaseAdmin, getSupabaseSql } from "./supabase";

describe("signed PDF storage fidelity", () => {
  it("returns the exact PDF bytes uploaded through the signed private-storage and public-download path", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 12);
    const original = Buffer.concat([Buffer.from("%PDF-1.7\n%UIT-fidelity\n"), Buffer.from(Array.from({ length: 8192 }, (_, index) => (index * 31) % 256))]);
    const fileName = `fidelity-${token}.pdf`;
    let storageKey: string | undefined;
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

      const slot = await createPendingResourceUploadSlot(owner!.id, { fileName, mimeType: "application/pdf", size: original.length });
      storageKey = slot.storageKey;
      const upload = await fetch(slot.signedUrl, { method: "PUT", headers: { "Content-Type": "application/pdf", "x-upsert": "false" }, body: original });
      expect(upload.ok).toBe(true);

      const verified = await verifyPendingResourceUpload(owner!.id, { fileName, mimeType: "application/pdf", size: original.length, storageKey });
      expect(verified.storageKey).toBe(storageKey);

      const resourceRows = await sql<Array<{ id: number }>>`
        INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by)
        VALUES (${`Signed fidelity verification ${token}`},${`signed-fidelity-${token}`},${null},${`Fidelity Subject ${token}`},${branch!.id},${studyYear!.id},${semester!.id},${resourceType!.id},'2025-26',${storageKey},${fileName},${original.length},'application/pdf','pending','private',${owner!.id})
        RETURNING id
      `;
      resourceId = resourceRows[0]?.id;
      expect(resourceId).toBeTruthy();
      await reviewResource(owner!.id, resourceId!, "approved");

      const download = await getSignedResourceDownload(owner!.id, resourceId!);
      const response = await fetch(download.url);
      expect(response.ok).toBe(true);
      const served = Buffer.from(await response.arrayBuffer());
      expect(createHash("sha256").update(served).digest("hex")).toBe(createHash("sha256").update(original).digest("hex"));
    } finally {
      if (resourceId) {
        await sql`DELETE FROM resource_events WHERE resource_id=${resourceId}`;
        await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(resourceId)}`;
        await sql`DELETE FROM resources WHERE id=${resourceId}`;
      }
      if (storageKey) await getSupabaseAdmin().storage.from(process.env.SUPABASE_STORAGE_BUCKET || "uit-resources").remove([storageKey]);
    }
  }, 20_000);
});
