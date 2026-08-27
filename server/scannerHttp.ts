import type { Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { TRPCError } from "@trpc/server";
import { sdk } from "./_core/sdk";
import { componentScanInput, componentScannerRouter } from "./routers/componentScanner";
import { csrfProtection } from "./security";

function statusForScannerError(error: TRPCError) {
  if (error.code === "UNAUTHORIZED") return 401;
  if (error.code === "FORBIDDEN") return 403;
  if (error.code === "BAD_REQUEST") return 400;
  if (error.code === "TOO_MANY_REQUESTS") return 429;
  if (error.code === "PRECONDITION_FAILED") return 503;
  return 502;
}

/**
 * Sends only an explicit JSON envelope ({ analysis }) for scanner results.
 * This avoids client transformer ambiguity while retaining existing protected
 * procedure validation, rate limits, CSRF checks, and no-persistence rules.
 */
export function registerScannerHttpRoutes(app: import("express").Express) {
  app.post("/api/component-scanner/analyze", rateLimit({
    windowMs: 60 * 1000,
    limit: 6,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many component scans. Please wait a minute and try again." },
  }), csrfProtection, async (req: Request, res: Response) => {
    const input = componentScanInput.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ error: "Use a valid compact JPG, PNG, or WebP image for analysis." });
      return;
    }
    try {
      const user = await sdk.authenticateRequest(req).catch(() => null);
      const analysis = await componentScannerRouter.createCaller({ req, res, user }).analyze(input.data);
      res.status(200).json({ analysis });
    } catch (error) {
      if (error instanceof TRPCError) {
        res.status(statusForScannerError(error)).json({ error: error.message });
        return;
      }
      res.status(502).json({ error: "Live Gemini analysis could not be prepared. Please retry in a moment; your image was not saved." });
    }
  });
}
