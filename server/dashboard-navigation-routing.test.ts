import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const layout = readFileSync(resolve(import.meta.dirname, "../client/src/components/DashboardLayout.tsx"), "utf8");
const resources = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Resources.tsx"), "utf8");

describe("dashboard-to-public navigation", () => {
  it("uses client route links instead of imperative sidebar location changes and exposes public-home controls", () => {
    expect(layout).toContain("<SidebarMenuButton\n                      asChild");
    expect(layout).toContain("<Link href={item.path === \"/resources\"");
    expect(layout).not.toContain("onClick={() => setLocation(item.path)}");
    expect(layout).toContain("Back to public hub");
    expect(layout).toContain('href="/" aria-label="Back to public home"');
  });

  it("preserves a safe protected return route when the public catalogue is opened from a dashboard view", () => {
    expect(resources).toContain("const requestedReturnTo = filterParams.get(\"returnTo\")");
    expect(resources).toContain('["/profile", "/my-uploads", "/submit", "/dashboard", "/saved-materials"].includes(requestedReturnTo)');
    expect(resources).toContain('next.set("returnTo", returnTo)');
    expect(resources).toContain('href={returnTo || "/"}');
    expect(resources).toContain('returnTo ? "Back to workspace" : "Hub"');
  });
});
