import { z } from "zod";
import { invokeLLM } from "../_core/llm";
import { protectedProcedure, router } from "../_core/trpc";

const MAX_ANALYSIS_PAYLOAD_CHARS = 6_800_000;
const ANALYSIS_TIMEOUT_MS = 18_000;
const IMAGE_DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const objectCategories = ["electronics", "vehicle", "plant", "device", "general", "uncertain"] as const;

const componentScanInput = z.object({
  imageDataUrl: z.string().trim().min(100).max(MAX_ANALYSIS_PAYLOAD_CHARS).regex(IMAGE_DATA_URL, "Use a JPG, PNG, or WebP image."),
  hint: z.string().trim().max(140).optional(),
  fileName: z.string().trim().max(180).optional(),
});

const componentAnalysis = z.object({
  analysisSource: z.enum(["ai", "fallback"]),
  objectCategory: z.enum(objectCategories),
  title: z.string().trim().min(1).max(110),
  objectType: z.string().trim().min(1).max(140),
  confidence: z.enum(["high", "medium", "low"]),
  summary: z.string().trim().min(1).max(800),
  visibleDetails: z.array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(260) })).min(1).max(6),
  pinGuidance: z.array(z.object({ pin: z.string().trim().min(1).max(80), function: z.string().trim().min(1).max(240) })).max(20),
  technicalOrGeneralDetails: z.string().trim().min(1).max(1000),
  referenceSearchTerm: z.string().trim().min(1).max(180),
  verificationSteps: z.array(z.string().trim().min(1).max(260)).min(1).max(4),
  safetyNote: z.string().trim().min(1).max(300),
});

const componentAnalysisSchema = {
  name: "universal_object_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      objectCategory: { type: "string", enum: objectCategories },
      title: { type: "string" },
      objectType: { type: "string" },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      summary: { type: "string" },
      visibleDetails: { type: "array", items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" } }, required: ["label", "value"], additionalProperties: false } },
      pinGuidance: { type: "array", items: { type: "object", properties: { pin: { type: "string" }, function: { type: "string" } }, required: ["pin", "function"], additionalProperties: false } },
      technicalOrGeneralDetails: { type: "string" },
      referenceSearchTerm: { type: "string" },
      verificationSteps: { type: "array", items: { type: "string" } },
      safetyNote: { type: "string" },
    },
    required: ["objectCategory", "title", "objectType", "confidence", "summary", "visibleDetails", "pinGuidance", "technicalOrGeneralDetails", "referenceSearchTerm", "verificationSteps", "safetyNote"],
    additionalProperties: false,
  },
} as const;

function contentText(content: string | Array<unknown>) {
  if (typeof content === "string") return content;
  return content.filter((item): item is { type: "text"; text: string } => typeof item === "object" && item !== null && "type" in item && (item as { type?: unknown }).type === "text" && "text" in item && typeof (item as { text?: unknown }).text === "string").map(item => item.text).join("\n");
}

function parseObjectAnalysis(text: string) {
  const unwrapped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(unwrapped) as Record<string, unknown>;
  return componentAnalysis.parse({ ...parsed, analysisSource: "ai" });
}

function withAnalysisTimeout<T>(task: Promise<T>, timeoutMs = ANALYSIS_TIMEOUT_MS) {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Vision analysis timed out")), timeoutMs);
    task.then(
      value => {
        clearTimeout(timeout);
        resolve(value);
      },
      error => {
        clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

function fallbackAnalysis(hint?: string) {
  const normalizedHint = hint?.toLowerCase() ?? "";
  const base = {
    analysisSource: "fallback" as const,
    confidence: "low" as const,
    safetyNote: "This fallback is not a verified photo identification. Check reliable documentation and avoid safety-critical decisions based on it alone.",
  };
  if (normalizedHint.includes("bc547")) return componentAnalysis.parse({ ...base, objectCategory: "electronics", title: "BC547 reference example — not photo-verified", objectType: "NPN bipolar junction transistor (educational reference)", summary: "The vision service is unavailable, so this is a BC547 learning reference based only on the typed context, not on image recognition.", visibleDetails: [{ label: "What to check", value: "Read the complete body marking and identify the manufacturer before wiring." }], pinGuidance: [{ pin: "TO-92 leads", function: "Lead order can vary by manufacturer and viewing orientation. Confirm the exact datasheet before wiring." }], technicalOrGeneralDetails: "A BJT uses a small base current to control collector-emitter current. Actual ratings and pin order depend on the verified part.", referenceSearchTerm: "BC547 transistor manufacturer datasheet", verificationSteps: ["Read the complete package marking.", "Compare orientation with the manufacturer datasheet.", "Check pin order with a multimeter or transistor tester before connecting it."], });
  if (/\blm35\b/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "electronics", title: "LM35 reference example — not photo-verified", objectType: "Analog temperature sensor (educational reference)", summary: "The vision service is unavailable, so this is an LM35 learning reference based only on the typed context, not on image recognition.", visibleDetails: [{ label: "What to check", value: "Read the full package marking and package style before applying power." }], pinGuidance: [{ pin: "TO-92 leads", function: "Lead order depends on the package orientation. Verify the exact manufacturer datasheet before applying power." }], technicalOrGeneralDetails: "The LM35 family produces an analog voltage proportional to temperature. Supply range, accuracy, and lead order must be confirmed from the verified datasheet.", referenceSearchTerm: "LM35 temperature sensor manufacturer datasheet", verificationSteps: ["Read the complete package marking.", "Confirm orientation against the manufacturer datasheet.", "Measure supply and output only on a low-voltage test setup."], });
  if (/(transistor|\bbjt\b|mosfet|\bfet\b)/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "electronics", title: "Transistor reference guide — not photo-verified", objectType: "Unverified transistor or switching component", summary: "The vision service is unavailable, so this learning guide uses the supplied filename or context only and does not identify the image.", visibleDetails: [{ label: "What to check", value: "Read the full package marking and capture a straight-on image of every lead." }], pinGuidance: [{ pin: "Package leads", function: "Do not assume lead order. Verify the exact part and orientation against its manufacturer datasheet." }], technicalOrGeneralDetails: "Transistors can have different electrical ratings and lead orders despite similar packages. Confirm the exact device before wiring or applying power.", referenceSearchTerm: "transistor package marking manufacturer datasheet", verificationSteps: ["Read the complete package marking.", "Confirm the package orientation.", "Verify pin order from the exact manufacturer datasheet."], });
  if (/(\bic\b|integrated.?circuit|microchip|op.?amp|555|lm358|74hc|74ls)/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "electronics", title: "IC reference guide — not photo-verified", objectType: "Unverified integrated circuit", summary: "The vision service is unavailable, so this learning guide uses the supplied filename or context only and does not identify the image.", visibleDetails: [{ label: "What to check", value: "Record the complete top marking, package shape, dot or notch orientation, and manufacturer logo." }], pinGuidance: [{ pin: "Package pins", function: "Pin numbering and function depend on the exact part and package. Use only the verified manufacturer datasheet." }], technicalOrGeneralDetails: "Similar-looking ICs can have different functions, supply voltages, and pinouts. Confirm the full marking and package before connecting power.", referenceSearchTerm: "integrated circuit top marking manufacturer datasheet", verificationSteps: ["Read every top-side code.", "Locate the matching manufacturer datasheet.", "Verify supply voltage and pinout before wiring."], });
  if (/(resistor|\bohm\b|\d+k\b|\d+m\b)/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "electronics", title: "Resistor reference guide — not photo-verified", objectType: "Unverified passive electronic component", summary: "The vision service is unavailable, so this learning guide uses the supplied filename or context only and does not read the image markings.", visibleDetails: [{ label: "What to check", value: "Record colour bands or printed codes, package size, and any power-rating information." }], pinGuidance: [], technicalOrGeneralDetails: "Resistors are non-polarized, but resistance, tolerance, power rating, and package type must be verified by markings, a meter, or a supplier datasheet.", referenceSearchTerm: "resistor color code package power rating reference", verificationSteps: ["Read colour bands or printed code.", "Measure resistance with power removed.", "Confirm power rating before installation."], });
  if (/(car|vehicle|automobile|sedan|suv|truck)/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "vehicle", title: "Vehicle reference guide — not photo-verified", objectType: "Unverified road vehicle", summary: "The vision service is unavailable. This is a general vehicle reference based only on the typed context, not an identification of the image, make, model, year, or history.", visibleDetails: [{ label: "What to verify", value: "Look for the manufacturer badge, model badge, body style, and official specification plate." }], pinGuidance: [], technicalOrGeneralDetails: "Vehicle specifications vary substantially by make, model, market, year, and optional equipment. Use an official manufacturer source or registration documents for factual details.", referenceSearchTerm: "vehicle make model official specifications", verificationSteps: ["Read the visible manufacturer and model badges.", "Compare the body shape and model year against official materials.", "Use the vehicle identification number only through authorized official channels."], });
  if (/(plant|leaf|flower|tree|herb)/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "plant", title: "Plant reference guide — not photo-verified", objectType: "Unverified plant or botanical specimen", summary: "The vision service is unavailable. This is a general plant-observation guide based only on the typed context, not a species identification from the image.", visibleDetails: [{ label: "What to observe", value: "Note leaf arrangement, edge shape, flowers, fruit, bark, and growing location." }], pinGuidance: [], technicalOrGeneralDetails: "Plant identification requires multiple observable traits and can be unsafe when confused species look alike. Use a local field guide or qualified botanist for confirmation.", referenceSearchTerm: "plant identification leaf flower local field guide", verificationSteps: ["Capture leaves and flowers from multiple angles.", "Record location and season.", "Confirm with a regional field guide before handling or consuming any specimen."], });
  if (/(arduino|esp32|microcontroller|sensor|device)/.test(normalizedHint)) return componentAnalysis.parse({ ...base, objectCategory: "device", title: "Device reference guide — not photo-verified", objectType: "Unverified electronic device or development board", summary: "The vision service is unavailable. This is a general device reference based only on the typed context, not an identification from the image.", visibleDetails: [{ label: "What to verify", value: "Read the board silkscreen, module label, revision, and connector markings." }], pinGuidance: [], technicalOrGeneralDetails: "Development boards and modules can look alike while using different voltage levels, pin mappings, and firmware. Confirm the exact board documentation before wiring.", referenceSearchTerm: "electronic device board marking official documentation", verificationSteps: ["Read every visible board marking.", "Locate the matching official documentation.", "Confirm voltage and pin labels before connecting peripherals."], });
  return componentAnalysis.parse({ ...base, objectCategory: "uncertain", title: "Uncertain object — fallback guidance", objectType: "Unverified object", summary: "The vision service could not return a complete result. This is a safe observation guide only; it does not identify the uploaded photo.", visibleDetails: [{ label: "Helpful next photo", value: "Show labels, markings, distinctive features, and the complete object in even lighting." }], pinGuidance: [], technicalOrGeneralDetails: "A reliable identification needs clear visible context. Avoid making safety, repair, medical, legal, or purchasing decisions from an unverified image result.", referenceSearchTerm: "identify object visible marking reliable reference", verificationSteps: ["Take a clear front and back photo.", "Include visible labels or markings.", "Compare only against reliable official or expert references."], });
}

/** Authenticated, no-persistence visual analysis endpoint for electronics and general objects. */
export const componentScannerRouter = router({
  analyze: protectedProcedure.input(componentScanInput).mutation(async ({ input }) => {
    const fallbackClues = [input.hint, input.fileName].filter(Boolean).join(" ");
    const hint = fallbackClues ? `The user supplied these unverified clues: “${fallbackClues}”. Treat them as unverified context only.` : "No optional context was supplied.";
    try {
      const response = await withAnalysisTimeout(invokeLLM({
        model: "gemini-3-flash-preview",
        maxTokens: 2600,
        response_format: { type: "json_schema", json_schema: componentAnalysisSchema },
        messages: [
          { role: "system", content: "You are a cautious universal visual-analysis assistant. Analyze an electronic component, car, plant, device, or general object only from visible evidence. Return the required schema exactly. Set objectCategory to electronics, vehicle, plant, device, general, or uncertain. visibleDetails must describe visual evidence or explicitly say what is unreadable. Use pinGuidance only for electronics with readable, supportable package/pin information; otherwise return an empty array. technicalOrGeneralDetails can explain general specifications, operation, or history but must not invent precise make, model, year, owner, location, ratings, pinout, or datasheet facts. Never identify people or infer sensitive traits. For unclear images, use title 'Uncertain object', category 'uncertain', and low confidence. Treat the user hint as unverified. For vehicles, do not claim a precise model/year without clear badge evidence and do not infer vehicle history. For plants, do not claim edible, medicinal, or toxic status. Always direct the user to verify through reliable official or expert references and include a practical safety note." },
          { role: "user", content: [{ type: "text", text: `Analyze the uploaded object. ${hint}` }, { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } }] },
        ],
      }));
      const content = response.choices[0]?.message.content;
      return parseObjectAnalysis(content ? contentText(content) : "");
    } catch {
      return fallbackAnalysis(fallbackClues);
    }
  }),
});

export { componentAnalysis, componentScanInput };
