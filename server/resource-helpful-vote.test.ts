import { afterEach, describe, expect, it } from "vitest";
import { getSupabaseSql } from "./supabase";
import { toggleHelpfulVote } from "./db";

let verificationUserId: number | undefined;

afterEach(async () => {
  if (verificationUserId) await getSupabaseSql()`DELETE FROM users WHERE id=${verificationUserId}`;
  verificationUserId = undefined;
});

describe("resource helpful votes", () => {
  it("creates one user-scoped helpful vote, returns an aggregate count, and removes it on a second action", async () => {
    const sql = getSupabaseSql();
    const [resource] = await sql<Array<{ id: number }>>`SELECT id FROM resources WHERE status='approved' AND visibility='public' ORDER BY id LIMIT 1`;
    expect(resource).toBeTruthy();
    const token = `vote-check-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const [user] = await sql<Array<{ id: number }>>`INSERT INTO users (open_id,name,email,login_method,role,institution_role,last_signed_in,profile_completed) VALUES (${token},'Helpful vote verification',${`${token}@example.invalid`},'test','user','student',NOW(),true) RETURNING id`;
    verificationUserId = user!.id;
    const added = await toggleHelpfulVote(verificationUserId, resource!.id);
    expect(added).toMatchObject({ helpful: true });
    expect(added.helpfulCount).toBeGreaterThanOrEqual(1);
    const [persisted] = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM resource_helpful_votes WHERE user_id=${verificationUserId} AND resource_id=${resource!.id}`;
    expect(Number(persisted?.count)).toBe(1);
    const removed = await toggleHelpfulVote(verificationUserId, resource!.id);
    expect(removed).toMatchObject({ helpful: false });
    const [remaining] = await sql<Array<{ count: number }>>`SELECT COUNT(*)::int AS count FROM resource_helpful_votes WHERE user_id=${verificationUserId} AND resource_id=${resource!.id}`;
    expect(Number(remaining?.count)).toBe(0);
  }, 15_000);
});
