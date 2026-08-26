import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function studentContext(): TrpcContext {
  return {
    user: { id: 91, openId: "student-access-test", name: "Student", email: "student@example.edu", loginMethod: "test", role: "user", institutionRole: "student", branchId: null, studyYearId: null, rollNumber: null, profileCompleted: false, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

function moderatorContext(): TrpcContext {
  return {
    user: { id: 92, openId: "moderator-access-test", name: "Moderator", email: "moderator@example.edu", loginMethod: "test", role: "admin", institutionRole: "moderator", branchId: null, studyYearId: null, rollNumber: null, profileCompleted: false, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

function teamMemberContext(institutionRole: "local_admin" | "contributor"): TrpcContext {
  return {
    user: { id: institutionRole === "local_admin" ? 93 : 94, openId: `${institutionRole}-access-test`, name: roleLabel(institutionRole), email: `${institutionRole}@example.edu`, loginMethod: "local", role: "user", institutionRole, branchId: null, studyYearId: null, rollNumber: null, profileCompleted: true, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}
function roleLabel(role: "local_admin" | "contributor") { return role === "local_admin" ? "Local Admin" : "Contributor"; }

function anonymousContext(): TrpcContext {
  return { user: null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] };
}

describe("management authorization", () => {
  it("denies a student access to analytics and footer settings", async () => {
    const caller = appRouter.createCaller(studentContext());
    await expect(caller.management.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.updateFooterDisclaimer({ value: "This is a sufficiently long test disclaimer that must not reach the data layer." })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.downloadAccessPolicy()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.updateDownloadAccessPolicy({ requireLogin: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("denies a student access to the approval queue", async () => {
    const caller = appRouter.createCaller(studentContext());
    await expect(caller.management.pendingResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.previewPendingResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.approvedResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.removeResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("denies unauthenticated callers any signed document download", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.student.signedDownload({ resourceId: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("allows moderators to review but denies them destructive resource removal", async () => {
    const caller = appRouter.createCaller(moderatorContext());
    await expect(caller.management.removeResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.approvedResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.announcements()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.createAnnouncement({ title: "Test announcement", summary: "A sufficiently descriptive test announcement.", body: "A sufficiently descriptive test announcement.", isPublished: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.downloadAccessPolicy()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.updateDownloadAccessPolicy({ requireLogin: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it.each(["local_admin", "contributor"] as const)("denies %s management, approval, removal, settings, and team-member actions", async institutionRole => {
    const caller = appRouter.createCaller(teamMemberContext(institutionRole));
    await expect(caller.management.pendingResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.reviewResource({ resourceId: 1, status: "approved" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.removeResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.announcements()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.teamMembers()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.createTeamMember({ name: "Forbidden Member", email: "forbidden@example.edu", password: "A sufficiently-long password", role: "contributor" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.downloadAccessPolicy()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.updateDownloadAccessPolicy({ requireLogin: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.system.notifyOwner({ title: "Forbidden", content: "Local team accounts cannot access generic administrator actions." })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
