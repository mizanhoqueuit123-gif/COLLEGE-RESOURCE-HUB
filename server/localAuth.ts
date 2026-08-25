import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { z } from "zod";
import { COOKIE_NAME, ONE_YEAR_MS } from "../shared/const";
import { createLocalAdminUser, getLocalLoginUser, markLocalUserSignedIn } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";

const scrypt = promisify(scryptCallback);
const passwordInput = z.string().min(14).max(160);
const emailInput = z.string().trim().email().max(320).transform(value => value.toLowerCase());

export async function hashLocalPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

async function verifyPassword(password: string, encoded: string) {
  const [algorithm, salt, expected] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !expected) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expectedBuffer = Buffer.from(expected, "hex");
  return expectedBuffer.length === derived.length && timingSafeEqual(expectedBuffer, derived);
}

export async function bootstrapGeneratedLocalAdmin() {
  const email = "admin@uit-resource-hub.local";
  const existing = await getLocalLoginUser(email);
  if (existing) return { created: false, email };
  const password = `UIT-${randomBytes(18).toString("base64url")}-Admin`;
  const user = await createLocalAdminUser({ openId: `local_${createHash("sha256").update(email).digest("hex").slice(0, 48)}`, email, name: "UIT Resource Hub Administrator", passwordHash: await hashLocalPassword(password) });
  return { created: true, email, password, userId: user.id };
}

export function registerLocalAuthRoutes(app: import("express").Express) {
  app.post("/api/local-auth/login", async (req: Request, res: Response) => {
    const parsedEmail = emailInput.safeParse(req.body?.email);
    const parsedPassword = passwordInput.safeParse(req.body?.password);
    if (!parsedEmail.success || !parsedPassword.success) { res.status(400).json({ error: "Invalid email or password." }); return; }
    const user = await getLocalLoginUser(parsedEmail.data);
    if (!user?.passwordHash || !(await verifyPassword(parsedPassword.data, user.passwordHash))) { res.status(401).json({ error: "Invalid email or password." }); return; }
    await markLocalUserSignedIn(user.id);
    const sessionToken = await sdk.createSessionToken(user.openId, { name: user.name || user.email || "Administrator", expiresInMs: ONE_YEAR_MS });
    res.cookie(COOKIE_NAME, sessionToken, { ...getSessionCookieOptions(req), maxAge: ONE_YEAR_MS });
    res.status(200).json({ success: true });
  });
}

export const localAuthForTest = { hashPassword: hashLocalPassword, verifyPassword };
