import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invokeLLM = vi.hoisted(() => vi.fn());
vi.mock("./_core/llm", () => ({ invokeLLM }));

import { componentAnalysis, componentScanInput, componentScannerRouter, MAX_IMAGE_BYTES } from "./routers/componentScanner";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const scannerPage = readFileSync(resolve(import.meta.dirname, "../client/src/pages/ComponentScanner.tsx"), "utf8");
const scannerRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/componentScanner.ts"), "utf8");
const server = readFileSync(resolve(import.meta.dirname, "../server/_core/index.ts"), "utf8");
const welcome = readFileSync(resolve(import.meta.dirname, "../client/src/components/WelcomeOverlay.tsx"), "utf8");

const validImage = `data:image/png;base64,${"A".repeat(160)}`;
const mockResult = {
  partNumber: "BC547",
  componentType: "NPN bipolar junction transistor",
  confidence: "high",
  description: "The visible marking is consistent with a BC547 transistor package.",
  pinConfiguration: [{ pin: "Verify package orientation", function: "Confirm the manufacturer datasheet pinout before wiring." }],
  workingPrinciple: "An NPN transistor uses a small base current to control collector-emitter current.",
  datasheetSearchTerm: "BC547 transistor",
  verificationSteps: ["Compare the printed marking with the manufacturer datasheet."],
  safetyNote: "Power the circuit off and verify the datasheet before wiring.",
};

describe("AI component scanner", () => {
  beforeEach(() => invokeLLM.mockReset());

  it("accepts only bounded supported image data URLs", () => {
    expect(componentScanInput.safeParse({ imageDataUrl: validImage }).success).toBe(true);
    expect(componentScanInput.safeParse({ imageDataUrl: `data:image/gif;base64,${"A".repeat(160)}` }).success).toBe(false);
    const oversized = `data:image/jpeg;base64,${"A".repeat(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 16)}`;
    expect(componentScanInput.safeParse({ imageDataUrl: oversized }).success).toBe(false);
  });

  it("asks the server-side visual model for strict structured output and returns validated analysis", async () => {
    invokeLLM.mockResolvedValue({ choices: [{ message: { content: JSON.stringify(mockResult) } }] });
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "It may be a BC547" })).resolves.toEqual(mockResult);
    expect(invokeLLM).toHaveBeenCalledWith(expect.objectContaining({ model: "gemini-3-flash-preview", maxTokens: 950, response_format: expect.objectContaining({ type: "json_schema" }) }));
    expect(componentAnalysis.parse(mockResult)).toEqual(mockResult);
  });

  it("keeps scanner analysis authenticated, rate-limited, transient, and separate from existing welcome behavior", () => {
    expect(scannerRouter).toContain("protectedProcedure");
    expect(scannerRouter).toContain("MAX_IMAGE_BYTES");
    expect(scannerPage).toContain("not written to UIT Resource Hub storage or its database");
    expect(scannerRouter).not.toContain("storagePut");
    expect(scannerRouter).not.toContain("insert(");
    expect(server).toContain("componentScanner.analyze");
    expect(server).toContain("limit: 6");
    expect(scannerPage).toContain('capture="environment"');
    expect(scannerPage).toContain("Use device camera");
    expect(scannerPage).toContain("Upload photo");
    expect(scannerPage).not.toContain("GEMINI_API_KEY");
    expect(welcome).toContain("sessionStorage.getItem(storageKey)");
  });

  it("registers clean scanner navigation without disturbing the static AEIE route", () => {
    expect(app).toContain('path={"/component-scanner"}');
    expect(app).toContain('path={"/aeie-hub"}');
    expect(home).toContain('href="/component-scanner"');
    expect(home).toContain("Component Scanner");
  });
});
