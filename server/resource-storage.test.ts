import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FILE_TOO_LARGE_MESSAGE, resourceUploadPolicy, validateExternalResourceUrl, validateResourceFile } from "./resourceStorage";

const publicDownloadSource = readFileSync(resolve(import.meta.dirname, "db.ts"), "utf8");

describe("resource upload validation", () => {
  it("accepts a declared PDF payload that matches its byte size", () => {
    const payload = Buffer.from("%PDF-1.7\nuit resource");
    expect(validateResourceFile({ fileName: "notes.pdf", mimeType: "application/pdf", size: payload.length, base64: payload.toString("base64") })).toEqual(payload);
  });
  it("preserves every original PDF byte through validation without compression or rewriting", () => {
    const original = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.from(Array.from({ length: 4096 }, (_, index) => index % 256))]);
    const validated = validateResourceFile({ fileName: "original-quality.pdf", mimeType: "application/pdf", size: original.length, base64: original.toString("base64") });
    expect(validated.equals(original)).toBe(true);
    expect(createHash("sha256").update(validated).digest("hex")).toBe(createHash("sha256").update(original).digest("hex"));
  });
  it("requests the original stored filename for secure downloads instead of a transformed preview", () => {
    expect(publicDownloadSource).toContain("createPrivateDownloadUrl(rows[0].fileKey, rows[0].fileName)");
  });
  it("accepts a correctly formed PDF at the exact 5 MB boundary", () => {
    const payload = Buffer.alloc(5 * 1024 * 1024);
    Buffer.from("%PDF-1.7\n").copy(payload);
    const validated = validateResourceFile({ fileName: "five-megabytes.pdf", mimeType: "application/pdf", size: payload.length, base64: payload.toString("base64") });
    expect(validated.length).toBe(payload.length);
    expect(validated.subarray(0, 5).toString()).toBe("%PDF-");
  });
  it("accepts a verified ZIP payload and rejects unsafe names, unsupported formats, and mismatched sizes", () => {
    const zipPayload = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]);
    expect(validateResourceFile({ fileName: "notes.zip", mimeType: "application/zip", size: zipPayload.length, base64: zipPayload.toString("base64") })).toEqual(zipPayload);
    expect(() => validateResourceFile({ fileName: "notes.exe", mimeType: "application/octet-stream", size: 1, base64: "YQ==" })).toThrow();
    expect(() => validateResourceFile({ fileName: "../notes.pdf", mimeType: "application/pdf", size: 1, base64: "YQ==" })).toThrow();
    expect(() => validateResourceFile({ fileName: "notes.pdf", mimeType: "application/pdf", size: 22, base64: "YQ==" })).toThrow();
    expect(() => validateResourceFile({ fileName: "large.pdf", mimeType: "application/pdf", size: 5 * 1024 * 1024 + 1, base64: "YQ==" })).toThrow(FILE_TOO_LARGE_MESSAGE);
    expect(resourceUploadPolicy.maxBytes).toBe(5 * 1024 * 1024);
    expect(resourceUploadPolicy.acceptedExtensions).toEqual([".pdf", ".zip"]);
  });
  it("allows Google Drive and OneDrive HTTPS links while rejecting unrelated or insecure links", () => {
    expect(validateExternalResourceUrl("https://drive.google.com/file/d/example/view")).toContain("drive.google.com");
    expect(validateExternalResourceUrl("https://1drv.ms/u/s!example")).toContain("1drv.ms");
    expect(() => validateExternalResourceUrl("http://drive.google.com/file/d/example")).toThrow();
    expect(() => validateExternalResourceUrl("https://example.com/resource.pdf")).toThrow();
  });
});
