import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("auth.superAdminBootstrapStatus", () => {
  it("reads the configured super-admin email only through the server-side status endpoint", async () => {
    process.env.SUPER_ADMIN_EMAIL = "mizanhoque.uit123@gmail.com";
    const ctx = {
      user: {
        id: 99,
        openId: "configured-super-admin",
        email: "mizanhoque.uit123@gmail.com",
        name: "Configured Admin",
        loginMethod: "manus",
        role: "admin",
        institutionRole: "super_admin",
        profileCompleted: true,
        branchId: null,
        studyYearId: null,
        rollNumber: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      },
      req: { protocol: "https", headers: {} },
      res: { clearCookie: () => undefined },
    } as unknown as TrpcContext;
    const caller = appRouter.createCaller(ctx);
    await expect(caller.auth.superAdminBootstrapStatus()).resolves.toEqual({ configured: true, matchesAuthenticatedUser: true });
  });
});
