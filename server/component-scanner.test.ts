import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invokeLLM = vi.hoisted(() => vi.fn());
vi.mock("./_core/llm", () => ({ invokeLLM }));

import { componentAnalysis, componentScanInput, componentScannerRouter } from "./routers/componentScanner";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const scannerPage = readFileSync(resolve(import.meta.dirname, "../client/src/pages/ComponentScanner.tsx"), "utf8");
const scannerRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/componentScanner.ts"), "utf8");
const server = readFileSync(resolve(import.meta.dirname, "../server/_core/index.ts"), "utf8");
const welcome = readFileSync(resolve(import.meta.dirname, "../client/src/components/WelcomeOverlay.tsx"), "utf8");
const pwaPrompt = readFileSync(resolve(import.meta.dirname, "../client/src/components/PwaInstallPrompt.tsx"), "utf8");
const assistantWidget = readFileSync(resolve(import.meta.dirname, "../client/src/components/AcademicChatWidget.tsx"), "utf8");

const validImage = `data:image/png;base64,${"A".repeat(160)}`;
const mockResult = {
  analysisSource: "ai",
  objectCategory: "electronics",
  title: "BC547",
  objectType: "NPN bipolar junction transistor",
  confidence: "high",
  summary: "The visible marking is consistent with a BC547 transistor package.",
  visibleDetails: [{ label: "Visible marking", value: "BC547" }],
  pinGuidance: [{ pin: "Verify package orientation", function: "Confirm the manufacturer datasheet pinout before wiring." }],
  technicalOrGeneralDetails: "An NPN transistor uses a small base current to control collector-emitter current.",
  referenceSearchTerm: "BC547 transistor datasheet",
  verificationSteps: ["Compare the printed marking with the manufacturer datasheet."],
  safetyNote: "Power the circuit off and verify the datasheet before wiring.",
};

describe("AI component scanner", () => {
  beforeEach(() => invokeLLM.mockReset());

  it("accepts supported image data URLs without an input-file byte restriction", () => {
    expect(componentScanInput.safeParse({ imageDataUrl: validImage }).success).toBe(true);
    expect(componentScanInput.safeParse({ imageDataUrl: `data:image/gif;base64,${"A".repeat(160)}` }).success).toBe(false);
  });

  it("asks the server-side visual model for JSON output and normalizes a valid analysis into the client contract", async () => {
    invokeLLM.mockResolvedValue({ choices: [{ message: { content: JSON.stringify(mockResult) } }] });
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "It may be a BC547" })).resolves.toEqual(mockResult);
    expect(invokeLLM).toHaveBeenCalledWith(expect.objectContaining({ model: "gemini-3-flash-preview", maxTokens: 3200, response_format: expect.objectContaining({ type: "json_object" }) }));
    expect(componentAnalysis.parse(mockResult)).toEqual(mockResult);
  });

  it("keeps real-provider JSON variants as live AI analysis instead of falling back", async () => {
    invokeLLM.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({
      title: "BC547B NPN Transistor",
      objectType: "Bipolar Junction Transistor",
      confidence: 0.99,
      summary: "A general-purpose low-power NPN transistor.",
      visibleDetails: ["TO-92 package", "BC547B marking"],
      pinGuidance: "Confirm the exact manufacturer datasheet before wiring the package leads.",
      technicalOrGeneralDetails: "The B suffix commonly indicates a gain classification.",
      referenceSearchTerm: "BC547B manufacturer datasheet",
      verificationSteps: ["Read the full part marking."],
      safetyNote: "Verify package orientation before applying power.",
    }) } }] });
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "TO-92 transistor" })).resolves.toMatchObject({
      analysisSource: "ai",
      objectCategory: "electronics",
      confidence: "high",
      title: "BC547B NPN Transistor",
      visibleDetails: expect.arrayContaining([expect.objectContaining({ label: "Visible observation", value: "TO-92 package" })]),
      pinGuidance: expect.arrayContaining([expect.objectContaining({ pin: "Pinout guidance" })]),
    });
  });

  it("returns a clearly labeled safe fallback instead of failing when the provider is unavailable or returns malformed content", async () => {
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    invokeLLM.mockRejectedValueOnce(new Error("upstream unavailable"));
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "BC547" })).resolves.toMatchObject({
      analysisSource: "fallback",
      title: "BC547 reference example — not photo-verified",
      confidence: "low",
    });
    invokeLLM.mockResolvedValueOnce({ choices: [{ message: { content: "not valid structured JSON" } }] });
    await expect(caller.analyze({ imageDataUrl: validImage })).resolves.toMatchObject({
      analysisSource: "fallback",
      title: "Uncertain object — fallback guidance",
      confidence: "low",
    });
    invokeLLM.mockRejectedValueOnce(new Error("upstream unavailable"));
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "This is a car" })).resolves.toMatchObject({
      analysisSource: "fallback",
      objectCategory: "vehicle",
      title: "Vehicle reference guide — not photo-verified",
    });
    invokeLLM.mockRejectedValueOnce(new Error("upstream unavailable"));
    await expect(caller.analyze({ imageDataUrl: validImage, fileName: "resistor-network.jpg" })).resolves.toMatchObject({
      analysisSource: "fallback",
      objectCategory: "electronics",
      title: "Resistor reference guide — not photo-verified",
    });
    invokeLLM.mockRejectedValueOnce(new Error("upstream unavailable"));
    await expect(caller.analyze({ imageDataUrl: validImage, fileName: "ic-lm358-board.png" })).resolves.toMatchObject({
      analysisSource: "fallback",
      objectCategory: "electronics",
      title: "IC reference guide — not photo-verified",
    });
  });

  it("keeps scanner analysis authenticated, rate-limited, transient, and separate from existing welcome behavior", () => {
    expect(scannerRouter).toContain("protectedProcedure");
    expect(scannerRouter).toContain("MAX_ANALYSIS_PAYLOAD_CHARS");
    expect(scannerRouter).toContain("ANALYSIS_TIMEOUT_MS = 18_000");
    expect(scannerRouter).toContain("withAnalysisTimeout");
    expect(scannerRouter).toContain("universal_object_analysis");
    expect(scannerRouter).toContain('objectCategory: "vehicle"');
    expect(scannerRouter).not.toContain("MAX_IMAGE_BYTES");
    expect(scannerPage).toContain("prepareImageForAnalysis");
    expect(scannerPage).toContain("INITIAL_MAX_ANALYSIS_DIMENSION");
    expect(scannerPage).toContain("releaseSelectedImage();");
    expect(scannerPage).toContain("No manual resize or compression is required.");
    expect(scannerPage).toContain("neither is written to UIT Resource Hub storage or its database");
    expect(scannerPage).not.toContain("Image too large");
    expect(scannerRouter).not.toContain("storagePut");
    expect(scannerRouter).not.toContain("insert(");
    expect(server).toContain("componentScanner.analyze");
    expect(server).toContain("limit: 6");
    expect(server).toContain('express.json({ limit: "8mb" })');
    expect(server).toContain('req.path.includes("/api/trpc/componentScanner.analyze")');
    expect(server).toContain('express.json({ limit: "1mb" })');
    expect(scannerPage).toContain('id="scanner-camera-input" ref={cameraInput} type="file" accept="image/*" capture="environment"');
    expect(scannerPage).toContain('id="scanner-upload-input" ref={uploadInput} type="file" accept="image/*"');
    expect(scannerPage).toContain('capture="environment"');
    expect(scannerPage).toContain('htmlFor="scanner-camera-input"');
    expect(scannerPage).toContain('htmlFor="scanner-upload-input"');
    expect(scannerPage).toContain("clearPickerFeedback");
    expect(scannerPage).toContain("Open gallery or files instead");
    expect(scannerPage).not.toContain("cameraInput.current?.click()");
    expect(scannerPage).not.toContain("uploadInput.current?.click()");
    expect(scannerPage).toContain("Use device camera");
    expect(scannerPage).toContain("Upload photo");
    expect(scannerPage).toContain("friendlyAnalysisError");
    expect(scannerPage).toContain("withClientTimeout");
    expect(scannerPage).toContain("clientFallback");
    expect(scannerPage).toContain("setFallbackResult(clientFallback(hint, file.name))");
    expect(scannerPage).toContain("fileName: file.name");
    expect(scannerPage).toContain("fallbackResult ?? scan.data");
    expect(scannerPage).toContain("The analyzer returned an unexpected response.");
    expect(scannerPage).toContain("Fallback reference guide:");
    expect(scannerPage).toContain("Universal Object &amp; Component Scanner");
    expect(scannerPage).toContain("Pin guidance");
    expect(scannerPage).not.toContain("navigator.mediaDevices.getUserMedia");
    expect(scannerPage).not.toContain("MediaStream");
    expect(scannerPage).not.toContain("Live device camera preview");
    expect(scannerPage).not.toContain("GEMINI_API_KEY");
    expect(scannerPage).toContain("pb-28 sm:pb-10");
    expect(scannerPage).toContain("touch-manipulation");
    expect(assistantWidget).toContain("useLocation");
    expect(assistantWidget).toContain('location.startsWith("/component-scanner")');
    expect(assistantWidget).toContain("return null;");
    expect(welcome).toContain("sessionStorage.getItem(storageKey)");
  });

  it("removes the fixed install button while retaining background service-worker registration", () => {
    expect(pwaPrompt).toContain('navigator.serviceWorker.register("/sw.js")');
    expect(pwaPrompt).toContain("return null;");
    expect(pwaPrompt).not.toContain("Install app");
    expect(pwaPrompt).not.toContain("fixed bottom-");
    expect(pwaPrompt).not.toContain("beforeinstallprompt");
  });

  it("registers clean scanner navigation without disturbing the static AEIE route", () => {
    expect(app).toContain('path={"/component-scanner"}');
    expect(app).toContain('path={"/aeie-hub"}');
    expect(home).toContain('href="/component-scanner"');
    expect(home).toContain("Component Scanner");
  });
});
