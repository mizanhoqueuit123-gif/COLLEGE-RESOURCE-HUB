import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dashboardSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Dashboard.tsx"), "utf8");

describe("super-admin resource removal controls", () => {
  it("uses the protected removal mutation for pending and approved resources", () => {
    expect(dashboardSource).toContain("trpc.management.removeResource.useMutation");
    expect(dashboardSource).toContain("Pending resources");
    expect(dashboardSource).toContain("Approved resources");
    expect(dashboardSource).toContain("requestRemoval(item.id, item.title)");
  });

  it("uses an accessible in-app confirmation instead of a browser-native destructive prompt", () => {
    expect(dashboardSource).toContain("<AlertDialog open={Boolean(removalTarget)}");
    expect(dashboardSource).toContain("Remove this resource?");
    expect(dashboardSource).toContain("Remove resource");
    expect(dashboardSource).not.toContain("window.confirm");
  });
});
