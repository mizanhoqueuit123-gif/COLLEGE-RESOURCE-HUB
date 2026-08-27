import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";

const MAX_ANALYSIS_PAYLOAD_CHARS = 6_800_000;
const ANALYSIS_TIMEOUT_MS = 18_000;
const GOOGLE_GEMINI_VISION_MODEL = "gemini-3.6-flash";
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

function extractImageBytes(imageDataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "Use a JPG, PNG, or WebP image." });
  return { mimeType: match[1], base64Data: match[2] };
}

function readGeminiText(payload: unknown) {
  const data = payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }> };
  return data.candidates?.flatMap(candidate => candidate.content?.parts ?? []).map(part => textValue(part.text)).filter(Boolean).join("\n") || "";
}

function safeGeminiError(message: string) {
  return new TRPCError({ code: "BAD_GATEWAY", message });
}

async function requestGoogleGeminiVision(imageDataUrl: string, hint: string) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Live Google Gemini visual analysis is not configured. Ask the platform administrator to add GEMINI_API_KEY." });
  const { mimeType, base64Data } = extractImageBytes(imageDataUrl);
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GOOGLE_GEMINI_VISION_MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "You are a cautious universal visual-analysis assistant. Analyze electronics, vehicles, plants, devices, or general objects only from visible evidence. Return JSON only with title, objectType, objectCategory, confidence, summary, visibleDetails, pinGuidance, technicalOrGeneralDetails, referenceSearchTerm, verificationSteps, and safetyNote. visibleDetails may be a string array or {label,value} array. pinGuidance may be an empty array, a string, or {pin,function} array and must be used only for electronics with readable, supportable package or pin information. Do not invent precise make, model, year, owner, location, ratings, pinout, datasheet facts, vehicle history, or plant edible, medicinal, or toxic status. Never identify people or infer sensitive traits. For unclear images, use title 'Uncertain object', category 'uncertain', and low confidence. Always include a practical safety note and verification steps." }] },
        contents: [{ role: "user", parts: [{ text: `Analyze the uploaded object. ${hint}` }, { inlineData: { mimeType, data: base64Data } }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.15, maxOutputTokens: 3600 },
      }),
      signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
    });
  } catch {
    throw safeGeminiError("Live Google Gemini visual analysis could not be reached. Please retry in a moment; your image was not saved.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw safeGeminiError("Live Google Gemini visual analysis did not complete. Please retry in a moment; your image was not saved.");
  const text = readGeminiText(payload);
  if (!text) throw safeGeminiError("Live Google Gemini returned no readable analysis. Please retry with a clear, close-up image; your image was not saved.");
  return text;
}

/** Authenticated, no-persistence direct Google Gemini Vision endpoint for electronics and general objects. */
export const componentScannerRouter = router({
  analyze: protectedProcedure.input(componentScanInput).mutation(async ({ input }) => {
    const clues = [input.hint, input.fileName].filter(Boolean).join(" ");
    const hint = clues ? `The user supplied these unverified clues: “${clues}”. Treat them as unverified context only.` : "No optional context was supplied.";
    try {
      return parseObjectAnalysis(await requestGoogleGeminiVision(input.imageDataUrl, hint));
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw safeGeminiError("Live Google Gemini returned an unreadable analysis. Please retry with a clear, close-up image; your image was not saved.");
    }
  }),
});

export { componentAnalysis, componentScanInput };
