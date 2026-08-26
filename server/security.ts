import { randomBytes, timingSafeEqual } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import type { NextFunction, Request, Response } from "express";

export const CSRF_COOKIE = "__Host-csrf_token";
export const CSRF_HEADER = "x-csrf-token";

function isSecureRequest(req: Request) {
  return req.secure || req.get("x-forwarded-proto") === "https";
}

export function issueCsrfToken(req: Request, res: Response, next: NextFunction) {
  const token = parseCookieHeader(req.headers.cookie ?? "")[CSRF_COOKIE];
  if (!token) {
    res.cookie(CSRF_COOKIE, randomBytes(32).toString("base64url"), {
      httpOnly: false,
      secure: true,
      sameSite: "none",
      path: "/",
      maxAge: 1000 * 60 * 60 * 8,
    });
  }
  next();
}

function sameOriginWhenPresent(req: Request) {
  const source = req.get("origin") ?? req.get("referer");
  if (!source) return true;
  try {
    const parsed = new URL(source);
    const expected = `${isSecureRequest(req) ? "https" : req.protocol}://${req.get("host")}`;
    return parsed.origin === expected;
  } catch {
    return false;
  }
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const cookieToken = parseCookieHeader(req.headers.cookie ?? "")[CSRF_COOKIE];
  const headerToken = req.get(CSRF_HEADER);
  const matches = Boolean(cookieToken && headerToken && cookieToken.length === headerToken.length && timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken)));
  if (!matches || !sameOriginWhenPresent(req)) {
    res.status(403).json({ error: "CSRF verification failed. Refresh the page and try again." });
    return;
  }
  next();
}
