import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { ensureBootstrapRole, getSuperAdminBootstrapStatus } from "./db";
import { managementRouter } from "./routers/manage";
import { assistantRouter } from "./routers/assistant";
import { iotRouter } from "./routers/iot";
import { publicRouter } from "./routers/public";
import { studentRouter } from "./routers/student";
import { componentScannerRouter } from "./routers/componentScanner";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(async ({ ctx }) => (ctx.user ? ensureBootstrapRole(ctx.user) : null)),
    superAdminBootstrapStatus: publicProcedure.query(({ ctx }) => getSuperAdminBootstrapStatus(ctx.user?.email)),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  public: publicRouter,
  student: studentRouter,
  management: managementRouter,
  assistant: assistantRouter,
  componentScanner: componentScannerRouter,
  iot: iotRouter,
});

export type AppRouter = typeof appRouter;
