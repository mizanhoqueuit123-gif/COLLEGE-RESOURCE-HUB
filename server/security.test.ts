import { describe, expect, it } from "vitest";
import { CSRF_COOKIE, CSRF_HEADER, csrfProtection, issueCsrfToken } from "./security";

function responseRecorder() {
  const record: { status?: number; body?: unknown; cookie?: { name: string; value: string; options: Record<string, unknown> } } = {};
  const response = {
    cookie: (name: string, value: string, options: Record<string, unknown>) => { record.cookie = { name, value, options }; },
    status: (status: number) => { record.status = status; return response; },
    json: (body: unknown) => { record.body = body; return response; },
  };
  return { response, record };
}

describe("CSRF protection", () => {
  it("issues a host-only CSRF cookie and accepts a same-origin matching double-submit token", () => {
    const issued = responseRecorder();
    let issuedNext = false;
    issueCsrfToken({ headers: {}, secure: true, get: () => undefined } as never, issued.response as never, () => { issuedNext = true; });
    expect(issuedNext).toBe(true);
    expect(issued.record.cookie).toMatchObject({ name: CSRF_COOKIE, options: { httpOnly: false, secure: true, sameSite: "none", path: "/" } });
    const token = issued.record.cookie!.value;
    const allowed = responseRecorder();
    let allowedNext = false;
    csrfProtection({ method: "POST", headers: { cookie: `${CSRF_COOKIE}=${token}` }, secure: true, protocol: "https", get: (name: string) => name === CSRF_HEADER ? token : name === "host" ? "example.edu" : name === "origin" ? "https://example.edu" : undefined } as never, allowed.response as never, () => { allowedNext = true; });
    expect(allowedNext).toBe(true);
    expect(allowed.record.status).toBeUndefined();
  });

  it("rejects state-changing requests with missing or mismatched tokens", () => {
    const rejected = responseRecorder();
    csrfProtection({ method: "POST", headers: { cookie: `${CSRF_COOKIE}=cookie-token` }, secure: true, protocol: "https", get: (name: string) => name === CSRF_HEADER ? "wrong-token" : name === "host" ? "example.edu" : undefined } as never, rejected.response as never, () => { throw new Error("CSRF guard should not continue"); });
    expect(rejected.record).toMatchObject({ status: 403, body: { error: expect.stringContaining("CSRF verification failed") } });
  });
});
