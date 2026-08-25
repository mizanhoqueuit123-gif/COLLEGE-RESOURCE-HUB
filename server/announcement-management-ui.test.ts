import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/components/AnnouncementManagement.tsx"), "utf8");

describe("super-admin announcement management UI", () => {
  it("wires create, edit, publication, and deletion controls to protected management procedures", () => {
    expect(source).toContain("trpc.management.announcements.useQuery");
    expect(source).toContain("trpc.management.createAnnouncement.useMutation");
    expect(source).toContain("trpc.management.updateAnnouncement.useMutation");
    expect(source).toContain("trpc.management.publishAnnouncement.useMutation");
    expect(source).toContain("trpc.management.removeAnnouncement.useMutation");
    expect(source).toContain("Announcement management");
    expect(source).toContain("Publish on the homepage now");
    expect(source).toContain("Delete this announcement?");
  });
});
