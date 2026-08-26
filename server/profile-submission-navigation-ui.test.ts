import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const dashboard = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Dashboard.tsx"), "utf8");
const layout = readFileSync(resolve(import.meta.dirname, "../client/src/components/DashboardLayout.tsx"), "utf8");
const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");

describe("role-aware profile navigation and contribution flow", () => {
  it("keeps generic account actions available while gating the Admin Dashboard menu item to Super Admin sessions", () => {
    expect(home).toContain("const isSuperAdmin = user.institutionRole === \"super_admin\"");
    expect(home).toContain("Your Profile");
    expect(home).toContain("My Uploads");
    expect(home).toContain("Logout");
    expect(home).toContain("isSuperAdmin ? <><DropdownMenuSeparator /><DropdownMenuItem");
    expect(home).toContain("Admin Dashboard");
    expect(home).toContain("backdrop-blur-2xl");
    expect(home).toContain("data-[state=open]:zoom-in-95");
  });

  it("routes public contribution calls to the separate authenticated submission experience and hides administration in submission mode", () => {
    expect(home).toContain('href="/submit"');
    expect(app).toContain('path={"/submit"}');
    expect(dashboard).toContain("export function SubmissionExperience");
    expect(dashboard).toContain("function DashboardContent({ submissionOnly = false }");
    expect(dashboard).toContain("const isSuperAdmin = !submissionOnly");
    expect(dashboard).toContain("<DashboardLayout hideAdminNavigation={submissionOnly}>");
    expect(dashboard).toContain("Contribution workspace");
    expect(layout).toContain("const getMenuItems = (isAdmin: boolean)");
    expect(layout).toContain("isAdmin ? [{ icon: LayoutDashboard, label: \"Admin dashboard\"");
    expect(layout).toContain('path: "/submit"');
    expect(layout).toContain("!hideAdminNavigation &&");
  });
});
