import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getMyUploads } from "./db";
import { getSupabaseSql } from "./supabase";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const layout = readFileSync(resolve(import.meta.dirname, "../client/src/components/DashboardLayout.tsx"), "utf8");

describe("separate account views", () => {
  it("routes profile-menu actions to distinct profile, owner-upload, and Super Admin management paths", () => {
    expect(home).toContain('href="/profile"');
    expect(home).toContain('href="/my-uploads"');
    expect(home).toContain('href="/dashboard"');
    expect(home).not.toContain('href="/dashboard#profile"');
    expect(home).not.toContain('href="/dashboard#my-uploads"');
    expect(app).toContain('path={"/profile"}');
    expect(app).toContain('path={"/my-uploads"}');
    expect(layout).toContain('user?.institutionRole === "super_admin"');
  });

  it("returns only the authenticated owner’s submitted resources in My Uploads", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 10);
    const userIds: number[] = [];
    const resourceIds: number[] = [];
    try {
      const [branch] = await sql<Array<{ id: number }>>`SELECT id FROM branches WHERE is_active=true ORDER BY display_order LIMIT 1`;
      const [studyYear] = await sql<Array<{ id: number }>>`SELECT id FROM study_years WHERE is_active=true ORDER BY display_order LIMIT 1`;
      const [semester] = await sql<Array<{ id: number }>>`SELECT id FROM semesters WHERE is_active=true ORDER BY display_order LIMIT 1`;
      const [resourceType] = await sql<Array<{ id: number }>>`SELECT id FROM resource_types WHERE is_active=true ORDER BY display_order LIMIT 1`;
      expect(branch?.id).toBeTruthy();
      expect(studyYear?.id).toBeTruthy();
      expect(semester?.id).toBeTruthy();
      expect(resourceType?.id).toBeTruthy();
      const ownerRows = await sql<Array<{ id: number }>>`INSERT INTO users (open_id,name,email,login_method,role,institution_role,last_signed_in,profile_completed) VALUES (${`owner-${token}`},'Owner scope test',${`owner-${token}@example.edu`},'test','user','student',NOW(),true) RETURNING id`;
      const otherRows = await sql<Array<{ id: number }>>`INSERT INTO users (open_id,name,email,login_method,role,institution_role,last_signed_in,profile_completed) VALUES (${`other-${token}`},'Other scope test',${`other-${token}@example.edu`},'test','user','student',NOW(),true) RETURNING id`;
      const ownerId = ownerRows[0]!.id; const otherId = otherRows[0]!.id; userIds.push(ownerId, otherId);
      const ownerTitle = `My uploads owner ${token}`; const otherTitle = `My uploads other ${token}`;
      const rows = await sql<Array<{ id: number }>>`INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by) VALUES (${ownerTitle},${`my-uploads-owner-${token}`},${null},'Scope subject',${branch!.id},${studyYear!.id},${semester!.id},${resourceType!.id},'2025-26','external:https://drive.google.com/file/d/owner-scope/view','External Google Drive resource',0,'text/uri-list','pending','private',${ownerId}),(${otherTitle},${`my-uploads-other-${token}`},${null},'Scope subject',${branch!.id},${studyYear!.id},${semester!.id},${resourceType!.id},'2025-26','external:https://drive.google.com/file/d/other-scope/view','External Google Drive resource',0,'text/uri-list','pending','private',${otherId}) RETURNING id`;
      resourceIds.push(...rows.map(row => row.id));
      const owned = await getMyUploads(ownerId);
      expect(owned.some(resource => resource.title === ownerTitle)).toBe(true);
      expect(owned.some(resource => resource.title === otherTitle)).toBe(false);
      expect(owned.every(resource => resource.status)).toBe(true);
    } finally {
      if (resourceIds.length) {
        await sql`DELETE FROM resource_events WHERE resource_id IN (${resourceIds[0] ?? 0},${resourceIds[1] ?? 0})`;
        await sql`DELETE FROM resources WHERE id IN (${resourceIds[0] ?? 0},${resourceIds[1] ?? 0})`;
      }
      if (userIds.length) await sql`DELETE FROM users WHERE id IN (${userIds[0] ?? 0},${userIds[1] ?? 0})`;
    }
  }, 20_000);
});
