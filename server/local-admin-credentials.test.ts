import { describe, expect, it } from "vitest";
import { CSRF_COOKIE, CSRF_HEADER } from "./security";

describe("configured local super-admin credentials", () => {
  it("authenticate through the local session endpoint", async () => {
    const email = process.env.LOCAL_ADMIN_EMAIL;
    const password = process.env.LOCAL_ADMIN_PASSWORD;
    expect(email).toBeTruthy();
    expect(password).toBeTruthy();
    const bootstrap = await fetch("http://localhost:3000/");
    const cookieHeader = bootstrap.headers.get("set-cookie") ?? "";
    const token = new RegExp(`${CSRF_COOKIE}=([^;]+)`).exec(cookieHeader)?.[1];
    expect(token).toBeTruthy();
    const response = await fetch("http://localhost:3000/api/local-auth/login", { method: "POST", headers: { "Content-Type": "application/json", Cookie: `${CSRF_COOKIE}=${token}`, [CSRF_HEADER]: token! }, body: JSON.stringify({ email, password }) });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
  });
});
