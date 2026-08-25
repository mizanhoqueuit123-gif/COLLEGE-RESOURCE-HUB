import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createAnnouncement, getPublicHomeData, listAnnouncementsForManagement, publishAnnouncement, removeAnnouncement, updateAnnouncement } from "./db";
import { getSupabaseSql } from "./supabase";

describe("managed announcement lifecycle", () => {
  it("creates, edits, publishes, unpublishes, and removes an announcement without leaking drafts to the homepage", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 10);
    let announcementId: number | undefined;
    try {
      const [actor] = await sql<Array<{ id: number }>>`SELECT id FROM users ORDER BY id LIMIT 1`;
      expect(actor?.id).toBeTruthy();
      const initialTitle = `Announcement verification ${token}`;
      const created = await createAnnouncement(actor!.id, { title: initialTitle, summary: `Initial verification message ${token}.`, body: `Initial verification message ${token}.`, isPublished: false });
      announcementId = created.id;
      expect((await listAnnouncementsForManagement()).find(item => item.id === announcementId)).toMatchObject({ title: initialTitle, isPublished: false });
      expect((await getPublicHomeData()).announcements.some(item => item.id === announcementId)).toBe(false);

      const updatedTitle = `Updated announcement ${token}`;
      const updated = await updateAnnouncement(actor!.id, announcementId, { title: updatedTitle, summary: `Updated homepage notice ${token}.`, body: `Updated homepage notice ${token}.`, isPublished: false });
      expect(updated).toMatchObject({ id: announcementId, title: updatedTitle, isPublished: false });

      await expect(publishAnnouncement(actor!.id, announcementId, true)).resolves.toMatchObject({ id: announcementId, isPublished: true });
      expect((await getPublicHomeData()).announcements).toContainEqual(expect.objectContaining({ id: announcementId, title: updatedTitle, summary: `Updated homepage notice ${token}.` }));

      await expect(publishAnnouncement(actor!.id, announcementId, false)).resolves.toMatchObject({ id: announcementId, isPublished: false });
      expect((await getPublicHomeData()).announcements.some(item => item.id === announcementId)).toBe(false);

      await expect(removeAnnouncement(actor!.id, announcementId)).resolves.toMatchObject({ id: announcementId, title: updatedTitle });
      expect((await listAnnouncementsForManagement()).some(item => item.id === announcementId)).toBe(false);
      expect((await getPublicHomeData()).announcements.some(item => item.id === announcementId)).toBe(false);
    } finally {
      if (announcementId) {
        await sql`DELETE FROM audit_logs WHERE entity_type='announcement' AND entity_id=${String(announcementId)}`;
        await sql`DELETE FROM announcements WHERE id=${announcementId}`;
      }
    }
  }, 35_000);
});
