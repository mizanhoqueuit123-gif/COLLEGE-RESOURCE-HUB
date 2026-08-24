import { describe, expect, it } from "vitest";
import { resourceUploadPolicy, validateResourceFile } from "./resourceStorage";

describe("resource upload validation", () => {
  it("accepts a declared PDF payload that matches its byte size", () => {
    const payload = Buffer.from("uit resource");
    expect(validateResourceFile({ fileName: "notes.pdf", mimeType: "application/pdf", size: payload.length, base64: payload.toString("base64") })).toEqual(payload);
  });
  it("rejects unsafe names, unsupported MIME types, and mismatched sizes", () => {
    expect(() => validateResourceFile({ fileName: "notes.exe", mimeType: "application/octet-stream", size: 1, base64: "YQ==" })).toThrow();
    expect(() => validateResourceFile({ fileName: "../notes.pdf", mimeType: "application/pdf", size: 1, base64: "YQ==" })).toThrow();
    expect(() => validateResourceFile({ fileName: "notes.pdf", mimeType: "application/pdf", size: 22, base64: "YQ==" })).toThrow();
    expect(resourceUploadPolicy.maxBytes).toBe(25 * 1024 * 1024);
  });
});
