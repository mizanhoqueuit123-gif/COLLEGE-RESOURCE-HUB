import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createLocalTeamMember, getLocalLoginUser, listTeamMembers, updateTeamMemberRole } from "./db";
import { localAuthForTest } from "./localAuth";
import { getSupabaseSql } from "./supabase";

describe("Super Admin team RBAC", () => {
  it("creates local team accounts with hashed passwords, supports role changes, and preserves the audit trail", async () => {
    const sql = getSupabaseSql();
    const token = randomUUID().slice(0, 10);
    const ids: number[] = [];
    try {
      const [actor] = await sql<Array<{ id: number }>>`SELECT id FROM users WHERE institution_role='super_admin' ORDER BY id LIMIT 1`;
      expect(actor?.id).toBeTruthy();
      const localAdminEmail = `local-admin-${token}@example.edu`;
      const contributorEmail = `contributor-${token}@example.edu`;
      const password = "Team account verification password 2026";
      const localAdmin = await createLocalTeamMember(actor!.id, { name: "Local Admin Verification", email: localAdminEmail, passwordHash: await localAuthForTest.hashPassword(password), role: "local_admin" });
      const contributor = await createLocalTeamMember(actor!.id, { name: "Contributor Verification", email: contributorEmail, passwordHash: await localAuthForTest.hashPassword(password), role: "contributor" });
      ids.push(localAdmin.id, contributor.id);
      expect((await getLocalLoginUser(localAdminEmail))?.institutionRole).toBe("local_admin");
      expect(await localAuthForTest.verifyPassword(password, (await getLocalLoginUser(contributorEmail))!.passwordHash!)).toBe(true);
      expect((await listTeamMembers()).filter(member => ids.includes(member.id)).map(member => member.institutionRole).sort()).toEqual(["contributor", "local_admin"]);
      await expect(updateTeamMemberRole(actor!.id, localAdmin.id, "contributor")).resolves.toMatchObject({ id: localAdmin.id, institutionRole: "contributor" });
      const accountRoles = await sql<Array<{ email: string; role: string; institutionRole: string }>>`SELECT email,role,institution_role AS "institutionRole" FROM users WHERE id IN (${localAdmin.id},${contributor.id}) ORDER BY email`;
      expect(accountRoles.every(account => account.role === "user" && account.institutionRole === "contributor")).toBe(true);
      const audits = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM audit_logs WHERE actor_id=${actor!.id} AND entity_type='user' AND entity_id IN (${String(localAdmin.id)},${String(contributor.id)}) AND action LIKE 'team_member.%'`;
      expect(audits[0]?.count).toBe(3);
    } finally {
      for (const id of ids) {
        await sql`DELETE FROM audit_logs WHERE entity_type='user' AND entity_id=${String(id)}`;
        await sql`DELETE FROM users WHERE id=${id}`;
      }
    }
  }, 20_000);
});
