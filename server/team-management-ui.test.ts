import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const teamSource = readFileSync(resolve(import.meta.dirname, "../client/src/components/TeamManagement.tsx"), "utf8");
const dashboardSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Dashboard.tsx"), "utf8");
const layoutSource = readFileSync(resolve(import.meta.dirname, "../client/src/components/DashboardLayout.tsx"), "utf8");

describe("Super Admin team management UI", () => {
  it("wires Local Admin and Contributor creation and role changes to protected management procedures", () => {
    expect(teamSource).toContain("trpc.management.teamMembers.useQuery");
    expect(teamSource).toContain("trpc.management.createTeamMember.useMutation");
    expect(teamSource).toContain("trpc.management.updateTeamMemberRole.useMutation");
    expect(teamSource).toContain("Local Admin");
    expect(teamSource).toContain("Contributor");
    expect(teamSource).toContain("Stored securely; it is never shown again.");
    expect(dashboardSource).toContain("<TeamManagement />");
    expect(layoutSource).toContain("Use a local team account");
  });
});
