import { describe, expect, it } from "vitest";

describe("Gemini server credential", () => {
  it("authenticates a lightweight model-list request without exposing the key", async () => {
    const key = process.env.GEMINI_API_KEY;
    expect(key).toBeTruthy();
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models", { headers: { "x-goog-api-key": key! }, signal: AbortSignal.timeout(15_000) });
    expect(response.ok).toBe(true);
  }, 20_000);
});
