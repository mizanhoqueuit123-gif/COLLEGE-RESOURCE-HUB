import { z } from "zod";
import { TRPCError } from "@trpc/server";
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
  analysisSource: z.literal("ai"),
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

function textValue(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function textList(value: unknown, limit: number) {
  if (!Array.isArray(value)) return [];
  return value.map(item => textValue(item)).filter(Boolean).slice(0, limit);
}

function normalizedConfidence(value: unknown): "high" | "medium" | "low" {
  if (typeof value === "number") return value >= 0.75 ? "high" : value >= 0.45 ? "medium" : "low";
  const text = textValue(value).toLowerCase();
  return text === "high" || text === "medium" || text === "low" ? text : "medium";
}

function normalizedCategory(value: unknown, title: string, objectType: string): (typeof objectCategories)[number] {
  const candidate = textValue(value).toLowerCase();
  if (objectCategories.includes(candidate as (typeof objectCategories)[number])) return candidate as (typeof objectCategories)[number];
  const clues = `${title} ${objectType}`.toLowerCase();
  if (/(transistor|resistor|capacitor|diode|integrated circuit|\bic\b|sensor|microcontroller|arduino|esp32|electronics)/.test(clues)) return "electronics";
  if (/(car|vehicle|automobile|sedan|suv|truck|motorcycle)/.test(clues)) return "vehicle";
  if (/(plant|leaf|flower|tree|herb)/.test(clues)) return "plant";
  if (/(device|board|module|appliance)/.test(clues)) return "device";
  return "general";
}

function normalizedVisibleDetails(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item, index) => {
    if (typeof item === "string") return { label: index === 0 ? "Visible observation" : `Visible observation ${index + 1}`, value: item.trim() };
    if (typeof item === "object" && item !== null) {
      const record = item as Record<string, unknown>;
      return { label: textValue(record.label, `Visible observation ${index + 1}`), value: textValue(record.value, textValue(record.description)) };
    }
    return { label: "", value: "" };
  }).filter(detail => detail.label && detail.value).slice(0, 6);
}

function normalizedPinGuidance(value: unknown) {
  if (typeof value === "string" && value.trim()) return [{ pin: "Pinout guidance", function: value.trim() }];
  if (!Array.isArray(value)) return [];
  return value.map((item, index) => {
    if (typeof item === "string") return { pin: `Pin guidance ${index + 1}`, function: item.trim() };
    if (typeof item === "object" && item !== null) {
      const record = item as Record<string, unknown>;
      return { pin: textValue(record.pin, `Pin guidance ${index + 1}`), function: textValue(record.function, textValue(record.description)) };
    }
    return { pin: "", function: "" };
  }).filter(detail => detail.pin && detail.function).slice(0, 20);
}

function parseObjectAnalysis(text: string) {
  const unwrapped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(unwrapped) as Record<string, unknown>;
  const title = textValue(parsed.title);
  if (!title) throw new Error("Vision response did not identify an object");
  const objectType = textValue(parsed.objectType, "Visible object or component");
  const visibleDetails = normalizedVisibleDetails(parsed.visibleDetails);
  const category = normalizedCategory(parsed.objectCategory ?? parsed.category, title, objectType);
  return componentAnalysis.parse({
    analysisSource: "ai",
    objectCategory: category,
    title,
    objectType,
    confidence: normalizedConfidence(parsed.confidence),
    summary: textValue(parsed.summary, "The analysis returned a visible object reference that should be verified before acting."),
    visibleDetails: visibleDetails.length ? visibleDetails : [{ label: "Visible evidence", value: "The model returned an identification but no separate visible-detail list." }],
    pinGuidance: category === "electronics" ? normalizedPinGuidance(parsed.pinGuidance) : [],
    technicalOrGeneralDetails: textValue(parsed.technicalOrGeneralDetails, textValue(parsed.details, "Consult reliable documentation for exact specifications.")),
    referenceSearchTerm: textValue(parsed.referenceSearchTerm, `${title} official documentation`),
    verificationSteps: textList(parsed.verificationSteps, 4).length ? textList(parsed.verificationSteps, 4) : ["Compare visible markings and distinctive features with a reliable official or expert reference."],
    safetyNote: textValue(parsed.safetyNote, "Verify the identification and exact specifications through reliable documentation before making safety-critical decisions."),
  });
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

/** Authenticated, no-persistence visual analysis endpoint for electronics and general objects. */
export const componentScannerRouter = router({
  analyze: protectedProcedure.input(componentScanInput).mutation(async ({ input }) => {
    const fallbackClues = [input.hint, input.fileName].filter(Boolean).join(" ");
    const hint = fallbackClues ? `The user supplied these unverified clues: “${fallbackClues}”. Treat them as unverified context only.` : "No optional context was supplied.";
    try {
      const response = await withAnalysisTimeout(invokeLLM({
        model: "gemini-3-flash-preview",
        maxTokens: 3200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are a cautious universal visual-analysis assistant. Analyze an electronic component, car, plant, device, or general object only from visible evidence. Return JSON only with title, objectType, objectCategory, confidence, summary, visibleDetails, pinGuidance, technicalOrGeneralDetails, referenceSearchTerm, verificationSteps, and safetyNote. visibleDetails may be a string array or {label,value} array. pinGuidance may be an empty array, a string, or {pin,function} array and must be used only for electronics with readable, supportable package/pin information. technicalOrGeneralDetails can explain general specifications, operation, or history but must not invent precise make, model, year, owner, location, ratings, pinout, or datasheet facts. Never identify people or infer sensitive traits. For unclear images, use title 'Uncertain object', category 'uncertain', and low confidence. Treat the user hint as unverified. For vehicles, do not claim a precise model/year without clear badge evidence and do not infer vehicle history. For plants, do not claim edible, medicinal, or toxic status. Always direct the user to verify through reliable official or expert references and include a practical safety note." },
          { role: "user", content: [{ type: "text", text: `Analyze the uploaded object. ${hint}` }, { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } }] },
        ],
      }));
      const content = response.choices[0]?.message.content;
      return parseObjectAnalysis(content ? contentText(content) : "");
    } catch {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "Live visual analysis is temporarily unavailable. Please retry in a moment; your image was not saved." });
    }
  }),
});

export { componentAnalysis, componentScanInput };
