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

describe("management authorization", () => {
  it("denies a student access to analytics and footer settings", async () => {
    const caller = appRouter.createCaller(studentContext());
    await expect(caller.management.dashboard()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.updateFooterDisclaimer({ value: "This is a sufficiently long test disclaimer that must not reach the data layer." })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("denies a student access to the approval queue", async () => {
    const caller = appRouter.createCaller(studentContext());
    await expect(caller.management.pendingResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.previewPendingResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.approvedResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.removeResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows moderators to review but denies them destructive resource removal", async () => {
    const caller = appRouter.createCaller(moderatorContext());
    await expect(caller.management.removeResource({ resourceId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.approvedResources()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.announcements()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.management.createAnnouncement({ title: "Test announcement", summary: "A sufficiently descriptive test announcement.", body: "A sufficiently descriptive test announcement.", isPublished: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
