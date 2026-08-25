import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatUploadTimestamp } from "../client/src/lib/formatUploadTimestamp";

const cardSource = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");
const dashboardSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Dashboard.tsx"), "utf8");
const dbSource = readFileSync(resolve(import.meta.dirname, "db.ts"), "utf8");

describe("resource upload timestamp display", () => {
  it("formats a valid database timestamp as a user-friendly uploaded-on label", () => {
    const result = formatUploadTimestamp(new Date("2026-08-25T09:00:00.000Z"));
    expect(result).toMatch(/^Uploaded on: /);
    expect(result).toContain("2026");
    expect(formatUploadTimestamp("not-a-date")).toBe("Upload time unavailable");
  });

  it("uses created_at-backed createdAt values on public catalogue and super-admin cards", () => {
    expect(dbSource).toContain('r.created_at AS "createdAt"');
    expect(cardSource).toContain("formatUploadTimestamp(resource.createdAt)");
    expect(dashboardSource).toContain("formatUploadTimestamp(item.createdAt)");
    expect(dashboardSource.match(/formatUploadTimestamp\(item\.createdAt\)/g)).toHaveLength(3);
  });
});
