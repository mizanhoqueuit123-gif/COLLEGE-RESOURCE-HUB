import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.hoisted(() => vi.fn());
vi.stubGlobal("fetch", fetchMock);

import { componentAnalysis, componentScanInput, componentScannerRouter } from "./routers/componentScanner";
import { getAcademicContext, getAcademicResourceHref } from "../client/src/lib/componentAcademicContext";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const scannerPage = readFileSync(resolve(import.meta.dirname, "../client/src/pages/ComponentScanner.tsx"), "utf8");
const materialRequestDialog = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/MaterialRequestDialog.tsx"), "utf8");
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
  advantages: ["Low-cost general-purpose switching and amplification."],
  limitations: ["Exact maximum ratings depend on the manufacturer datasheet."],
  realWorldUses: ["Small-signal amplifier and logic-level switching stages."],
  integrationContext: "Use with a current-limiting base resistor in a low-voltage control or amplifier circuit.",
  referenceSearchTerm: "BC547 transistor datasheet",
  verificationSteps: ["Compare the printed marking with the manufacturer datasheet."],
  safetyNote: "Power the circuit off and verify the datasheet before wiring.",
};

describe("AI component scanner", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    process.env.GEMINI_API_KEY = "test-server-only-key";
  });

  it("accepts supported image data URLs without an input-file byte restriction", () => {
    expect(componentScanInput.safeParse({ imageDataUrl: validImage }).success).toBe(true);
    expect(componentScanInput.safeParse({ imageDataUrl: `data:image/gif;base64,${"A".repeat(160)}` }).success).toBe(false);
    expect(componentScanInput.safeParse({ imageDataUrl: `data:image/png;base64,${"A".repeat(300_000)}` }).success).toBe(false);
  });

  it("sends transient image bytes to the direct server-side Google Gemini Vision route and normalizes live JSON into the client contract", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue({ candidates: [{ content: { parts: [{ text: JSON.stringify(mockResult) }] } }] }) });
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "It may be a BC547" })).resolves.toEqual(mockResult);
    expect(fetchMock).toHaveBeenCalledWith("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ "Content-Type": "application/json", "x-goog-api-key": "test-server-only-key" }),
      body: expect.stringContaining('"inlineData"'),
    }));
    expect(fetchMock.mock.calls[0]?.[1]?.body).toContain('"mimeType":"image/png"');
    expect(fetchMock.mock.calls[0]?.[1]?.body).toContain('"data":"');
    expect(componentAnalysis.parse(mockResult)).toEqual(mockResult);
  });

  it("keeps real-provider JSON variants as live AI analysis instead of falling back", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      title: "BC547B NPN Transistor",
      objectType: "Bipolar Junction Transistor",
      confidence: 0.99,
      summary: "A general-purpose low-power NPN transistor.",
      visibleDetails: ["TO-92 package", "BC547B marking"],
      pinGuidance: "Confirm the exact manufacturer datasheet before wiring the package leads.",
      technicalOrGeneralDetails: "The B suffix commonly indicates a gain classification.",
      advantages: ["Useful for low-power switching."],
      limitations: ["Not suitable for high-power loads without a driver stage."],
      realWorldUses: ["Signal amplification."],
      integrationContext: "Bias the base through a resistor in an amplifier stage.",
      referenceSearchTerm: "BC547B manufacturer datasheet",
      verificationSteps: ["Read the full part marking."],
      safetyNote: "Verify package orientation before applying power.",
    }) }] } }] }) });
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

  it("normalizes fenced JSON aliases and readable raw Gemini text into renderable live analysis", async () => {
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    fetchMock.mockResolvedValueOnce({ ok: true, json: vi.fn().mockResolvedValue({ outputText: "```json\n{\"name\":\"LM35 temperature sensor\",\"description\":\"An analog temperature sensor in a TO-92 package.\",\"type\":\"Temperature sensor\",\"confidence\":\"high\",\"details\":{\"Package\":\"TO-92\"},\"pins\":{\"Output\":\"Analog temperature signal\"}}\n```" }) });
    await expect(caller.analyze({ imageDataUrl: validImage })).resolves.toMatchObject({
      analysisSource: "ai",
      objectCategory: "electronics",
      title: "LM35 temperature sensor",
      summary: "An analog temperature sensor in a TO-92 package.",
      visibleDetails: [{ label: "Package", value: "TO-92" }],
      pinGuidance: [{ pin: "Output", function: "Analog temperature signal" }],
    });
    fetchMock.mockResolvedValueOnce({ ok: true, json: vi.fn().mockResolvedValue({ candidates: [{ content: { parts: [{ text: "Identified object: BC547 transistor\nDescription: A small-signal transistor in a TO-92 package.\nConfidence: high\nPins: Verify the exact datasheet lead order.\nAdvantages: Low cost switching\nLimitations: Check the power rating\nReal-world uses: Small signal amplification\nCircuit integration: Use a base resistor in a common-emitter stage" }] } }] }) });
    await expect(caller.analyze({ imageDataUrl: validImage })).resolves.toMatchObject({
      analysisSource: "ai",
      objectCategory: "electronics",
      title: "BC547 transistor",
      confidence: "high",
      pinGuidance: [{ pin: "Pinout guidance", function: "Verify the exact datasheet lead order." }],
      advantages: ["Low cost switching"],
      limitations: ["Check the power rating"],
      realWorldUses: ["Small signal amplification"],
      integrationContext: "Use a base resistor in a common-emitter stage",
    });
  });

  it("maps identified engineering components to lightweight B.Tech study context and direct UIT catalogue links", () => {
    const transistor = getAcademicContext({ title: "BC547 NPN transistor", objectType: "BJT", summary: "A small signal transistor.", details: "TO-92" });
    expect(transistor.targetYear).toBe("2nd Year B.Tech");
    expect(transistor.targetSemester).toBe("Semester 3");
    expect(transistor.subjects).toContainEqual({ semester: "Semester 3", subject: "Analog Electronics & Circuits" });
    expect(transistor.subjects).toContainEqual({ semester: "Semester 5", subject: "Power & Industrial Electronics" });
    expect(transistor.practicalExperiment).toContain("common-emitter");

    const sensor = getAcademicContext({ title: "LM35 temperature sensor", objectType: "Temperature sensor", summary: "Analogue sensor", details: "TO-92" });
    expect(sensor.targetYear).toBe("2nd Year B.Tech");
    expect(sensor.subjects).toContainEqual({ semester: "Semester 3", subject: "Sensors & Transducers" });
    expect(sensor.subjects).toContainEqual({ semester: "Semester 4", subject: "Industrial Instrumentation" });
    expect(sensor.practicalExperiment).toContain("Calibrate");
    expect(getAcademicResourceHref(sensor.resourceQuery)).toBe("/resources?branch=aeie&scope=branch&q=Sensors+Transducers");
  });

  it("returns a safe explicit gateway error when no live Gemini response exists, while mapping readable text instead of inventing a fallback", async () => {
    const caller = componentScannerRouter.createCaller({ user: { id: 1 } } as any);
    fetchMock.mockRejectedValueOnce(new Error("upstream unavailable: secret response body"));
    await expect(caller.analyze({ imageDataUrl: validImage, hint: "BC547" })).rejects.toMatchObject({
      code: "BAD_GATEWAY",
      message: "Live Google Gemini visual analysis could not be reached. Please retry in a moment; your image was not saved.",
    });
    fetchMock.mockResolvedValueOnce({ ok: true, json: vi.fn().mockResolvedValue({ candidates: [{ content: { parts: [{ text: "not valid structured JSON" }] } }] }) });
    await expect(caller.analyze({ imageDataUrl: validImage })).resolves.toMatchObject({
      analysisSource: "ai",
      title: "not valid structured JSON",
      objectType: "Visible object or component",
    });
  });

  it("keeps scanner analysis authenticated, rate-limited, transient, and separate from existing welcome behavior", () => {
    expect(scannerRouter).toContain("protectedProcedure");
    expect(scannerRouter).toContain("MAX_ANALYSIS_PAYLOAD_CHARS");
    expect(scannerRouter).toContain("MAX_ANALYSIS_PAYLOAD_CHARS = 300_000");
    expect(scannerRouter).toContain("ANALYSIS_TIMEOUT_MS = 45_000");
    expect(scannerRouter).toContain("AbortSignal.timeout(ANALYSIS_TIMEOUT_MS)");
    expect(scannerRouter).toContain('responseMimeType: "application/json"');
    expect(scannerRouter).toContain('GOOGLE_GEMINI_VISION_MODEL = "gemini-3.6-flash"');
    expect(scannerRouter).toContain("generativelanguage.googleapis.com");
    expect(scannerRouter).toContain("inlineData");
    expect(scannerRouter).toContain("GEMINI_API_KEY");
    expect(scannerRouter).toContain("extractJsonRecord");
    expect(scannerRouter).toContain("mapReadableGeminiText");
    expect(scannerRouter).toContain("technicalPoints");
    expect(scannerRouter).toContain("realWorldUses");
    expect(scannerRouter).toContain("integrationContext");
    expect(scannerRouter).toContain("withoutMarkdownFences");
    expect(scannerRouter).toContain(".output(componentAnalysis)");
    expect(scannerRouter).not.toContain("invokeLLM");
    expect(scannerRouter).toContain('code: "BAD_GATEWAY"');
    expect(scannerRouter).toContain("your image was not saved");
    expect(scannerRouter).not.toContain("fallbackAnalysis");
    expect(scannerRouter).toContain('"vehicle"');
    expect(scannerRouter).not.toContain("MAX_IMAGE_BYTES");
    expect(scannerPage).toContain("prepareImageForAnalysis");
    expect(scannerPage).toContain("MAX_ANALYSIS_DATA_URL_CHARS = 280_000");
    expect(scannerPage).toContain("INITIAL_MAX_ANALYSIS_DIMENSION = 1024");
    expect(scannerPage).toContain("MIN_ANALYSIS_DIMENSION = 360");
    expect(scannerPage).toContain("ANALYSIS_JPEG_QUALITIES = [0.8, 0.68, 0.56]");
    expect(scannerPage).toContain("timeoutMs = 45_000");
    expect(scannerPage).toContain("releaseSelectedImage();");
    expect(scannerPage).toContain("no manual resize or compression is required.");
    expect(scannerPage).toContain("neither is written to UIT Resource Hub storage or its database");
    expect(scannerPage).not.toContain("Image too large");
    expect(scannerRouter).not.toContain("storagePut");
    expect(scannerRouter).not.toContain("insert(");
    expect(server).toContain("componentScanner.analyze");
    expect(server).toContain("limit: 6");
    expect(server).toContain('express.json({ limit: "8mb" })');
    expect(server).toContain('req.path.includes("/api/trpc/componentScanner.analyze")');
    expect(server).toContain('express.json({ limit: "1mb" })');
    expect(server).toContain('req.path.includes("componentScanner.analyze") ? next() : csrfProtection(req, res, next)');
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
    expect(scannerPage).toContain("unable to transform response from server");
    expect(scannerPage).toContain("withClientTimeout");
    expect(scannerPage).toContain("fileName: file.name");
    expect(scannerPage).toContain("normalizeLiveScannerResult");
    expect(scannerPage).toContain("const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);");
    expect(scannerPage).toContain("setAnalysisResult(normalizeLiveScannerResult(response));");
    expect(scannerPage).toContain("const result = analysisResult;");
    expect(scannerPage).toContain("trpc.componentScanner.analyze.useMutation()");
    expect(scannerPage).toContain("scan.mutateAsync");
    expect(scannerPage).toContain("const isAnalyzing = scan.isPending;");
    expect(scannerPage).not.toContain("requestLiveScannerAnalysis");
    expect(scannerPage).not.toContain("clientFallback");
    expect(scannerPage).not.toContain("setFallbackResult");
    expect(scannerPage).not.toContain("fallbackResult ?? scan.data");
    expect(scannerPage).toContain("The analyzer returned an unexpected response.");
    expect(scannerPage).not.toContain("Fallback reference guide:");
    expect(scannerPage).toContain("Live Gemini visual analysis:");
    expect(scannerPage).toContain("Key takeaways");
    expect(scannerPage).toContain("Quick note:");
    expect(scannerPage).toContain("primaryUseLine");
    expect(scannerPage).toContain("Technical reference notes");
    expect(scannerPage).toContain("Universal technical breakdown");
    expect(scannerPage).toContain("Advantages");
    expect(scannerPage).toContain("Limitations");
    expect(scannerPage).toContain("Practical real-world uses");
    expect(scannerPage).toContain("Circuit / operational context");
    expect(scannerPage).toContain("Related UIT study materials");
    expect(scannerPage).toContain("No approved college PDF currently matches this component.");
    expect(scannerPage).toContain("Request Notes for this Component");
    expect(scannerPage).toContain("Search official datasheet");
    expect(scannerPage).toContain("MaterialRequestDialog");
    expect(scannerPage).toContain("const [materialRequestSent, setMaterialRequestSent] = useState(false);");
    expect(scannerPage).toContain('aria-label="Instant AI Study Breakdown"');
    expect(scannerPage).toContain("Instant AI Study Breakdown");
    expect(scannerPage).toContain("Your request is sent—continue studying now.");
    expect(scannerPage).toContain("This guide is derived from the live Gemini scan already shown above; no second image analysis or stored scan record is created.");
    expect(scannerPage).toContain("Working principle");
    expect(scannerPage).toContain("Pin configuration");
    expect(scannerPage).toContain("Practical lab uses");
    expect(scannerPage).toContain("onRequestSubmitted={() => setMaterialRequestSent(true)}");
    expect(scannerPage).toContain("!hasLocalNotes && materialRequestSent");
    expect(materialRequestDialog).toContain("onRequestSubmitted?: () => void");
    expect(materialRequestDialog).toContain("onOpenChange(false); onRequestSubmitted?.();");
    expect(scannerPage).toContain("Academic Curriculum Match");
    expect(scannerPage).toContain("Target B.Tech year");
    expect(scannerPage).toContain("Relevant practical experiment");
    expect(scannerPage).toContain("View College Notes for this Component");
    expect(scannerPage).toContain("getAcademicContext");
    expect(scannerPage).toContain("getAcademicResourceHref");
    expect(scannerPage).toContain('aria-label="Key takeaways"');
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
