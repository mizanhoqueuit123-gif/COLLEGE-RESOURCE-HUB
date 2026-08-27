import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";

const MAX_ANALYSIS_PAYLOAD_CHARS = 300_000;
const ANALYSIS_TIMEOUT_MS = 45_000;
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
  advantages: z.array(z.string().trim().min(1).max(260)).min(1).max(4),
  limitations: z.array(z.string().trim().min(1).max(260)).min(1).max(4),
  realWorldUses: z.array(z.string().trim().min(1).max(260)).min(1).max(4),
  integrationContext: z.string().trim().min(1).max(700),
  referenceSearchTerm: z.string().trim().min(1).max(180),
  verificationSteps: z.array(z.string().trim().min(1).max(260)).min(1).max(4),
  safetyNote: z.string().trim().min(1).max(300),
});

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(/\r/g, "").trim();
}

function boundedText(value: unknown, fallback: string, max: number) {
  const normalized = cleanText(value).replace(/\s+/g, " ").trim().slice(0, max).trim();
  return normalized || fallback;
}

function textList(value: unknown, limit: number, maxLength: number) {
  if (!Array.isArray(value)) return [];
  return value.map(item => boundedText(item, "", maxLength)).filter(Boolean).slice(0, limit);
}

function technicalPoints(value: unknown, fallback: string, limit = 4) {
  const arrayPoints = textList(value, limit, 260);
  if (arrayPoints.length) return arrayPoints;
  if (typeof value === "string") {
    const stringPoints = value.split(/\n|[;•]/).map(point => boundedText(point.replace(/^[-*\d.)\s]+/, ""), "", 260)).filter(Boolean).slice(0, limit);
    if (stringPoints.length) return stringPoints;
  }
  return [fallback];
}

function normalizedConfidence(value: unknown): "high" | "medium" | "low" {
  if (typeof value === "number") return value >= 0.75 ? "high" : value >= 0.45 ? "medium" : "low";
  const text = boundedText(value, "", 24).toLowerCase();
  if (text === "high" || text === "medium" || text === "low") return text;
  if (/\b(?:0\.[89]|9\d%|high)\b/.test(text)) return "high";
  if (/\b(?:0\.[5-7]|[5-7]\d%|medium|moderate)\b/.test(text)) return "medium";
  return "medium";
}

function normalizedCategory(value: unknown, title: string, objectType: string): (typeof objectCategories)[number] {
  const candidate = boundedText(value, "", 32).toLowerCase();
  if (objectCategories.includes(candidate as (typeof objectCategories)[number])) return candidate as (typeof objectCategories)[number];
  const clues = `${title} ${objectType}`.toLowerCase();
  if (/(transistor|resistor|capacitor|diode|integrated circuit|\bic\b|sensor|microcontroller|arduino|esp32|electronics)/.test(clues)) return "electronics";
  if (/(car|vehicle|automobile|sedan|suv|truck|motorcycle)/.test(clues)) return "vehicle";
  if (/(plant|leaf|flower|tree|herb)/.test(clues)) return "plant";
  if (/(device|board|module|appliance)/.test(clues)) return "device";
  return "general";
}

function normalizedVisibleDetails(value: unknown, summary: string) {
  if (typeof value === "string") {
    const entries = value.split(/\n|[;•]/).map(entry => boundedText(entry.replace(/^[-*\d.)\s]+/, ""), "", 260)).filter(Boolean);
    if (entries.length) return entries.slice(0, 6).map((entry, index) => ({ label: index === 0 ? "Gemini observation" : `Gemini observation ${index + 1}`, value: entry }));
  }
  if (Array.isArray(value)) {
    const details = value.map((item, index) => {
      if (typeof item === "string") return { label: index === 0 ? "Visible observation" : `Visible observation ${index + 1}`, value: boundedText(item, "", 260) };
      if (isRecord(item)) return { label: boundedText(item.label ?? item.name ?? item.key, `Visible observation ${index + 1}`, 80), value: boundedText(item.value ?? item.description ?? item.detail, "", 260) };
      return { label: "", value: "" };
    }).filter(detail => detail.label && detail.value).slice(0, 6);
    if (details.length) return details;
  }
  if (isRecord(value)) {
    const details = Object.entries(value).map(([label, detail]) => ({ label: boundedText(label, "Visible observation", 80), value: boundedText(detail, "", 260) })).filter(detail => detail.value).slice(0, 6);
    if (details.length) return details;
  }
  return [{ label: "Gemini response", value: boundedText(summary, "The model returned a concise visual analysis.", 260) }];
}

function normalizedPinGuidance(value: unknown) {
  if (typeof value === "string" && cleanText(value)) return [{ pin: "Pinout guidance", function: boundedText(value, "", 240) }];
  if (Array.isArray(value)) return value.map((item, index) => {
    if (typeof item === "string") return { pin: `Pin guidance ${index + 1}`, function: boundedText(item, "", 240) };
    if (isRecord(item)) return { pin: boundedText(item.pin ?? item.name ?? item.label, `Pin guidance ${index + 1}`, 80), function: boundedText(item.function ?? item.description ?? item.value, "", 240) };
    return { pin: "", function: "" };
  }).filter(detail => detail.pin && detail.function).slice(0, 20);
  if (isRecord(value)) return Object.entries(value).map(([pin, functionDescription]) => ({ pin: boundedText(pin, "Pinout guidance", 80), function: boundedText(functionDescription, "", 240) })).filter(detail => detail.function).slice(0, 20);
  return [];
}

function withoutMarkdownFences(text: string) {
  return text.trim().replace(/^```(?:json|javascript|text)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function extractJsonRecord(text: string): UnknownRecord | null {
  const clean = withoutMarkdownFences(text);
  const candidates = [clean];
  const firstBrace = clean.indexOf("{");
  const lastBrace = clean.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) candidates.push(clean.slice(firstBrace, lastBrace + 1));
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (isRecord(parsed)) return parsed;
    } catch {
      // A readable Gemini text response is converted below instead of failing the scanner contract.
    }
  }
  return null;
}

function textLines(text: string) {
  return withoutMarkdownFences(text).split("\n").map(line => line.replace(/^\s*(?:#{1,6}\s*|[-*•]\s*|\d+[.)]\s*)/, "").trim()).filter(Boolean);
}

function labelledLine(lines: string[], labels: RegExp) {
  const line = lines.find(entry => labels.test(entry));
  return line ? line.replace(labels, "").trim() : "";
}

function mapReadableGeminiText(text: string): UnknownRecord {
  const lines = textLines(text);
  const title = labelledLine(lines, /^(?:title|identified(?:\s+object)?|object|component)\s*[:\-]\s*/i) || lines[0] || "Gemini visual analysis";
  const description = labelledLine(lines, /^(?:summary|description|analysis)\s*[:\-]\s*/i) || lines.filter(line => line !== lines[0]).join(" ") || lines[0] || "Gemini returned a readable visual response.";
  const details = lines.filter(line => !/^(?:title|identified(?:\s+object)?|object|component|summary|description|analysis|confidence|type|category|pin(?:out|s)?|safety)\s*[:\-]/i.test(line)).slice(0, 6);
  return {
    title, summary: description, description, visibleDetails: details, details,
    objectType: labelledLine(lines, /^(?:object\s+type|type)\s*[:\-]\s*/i),
    confidence: labelledLine(lines, /^confidence\s*[:\-]\s*/i),
    pinGuidance: labelledLine(lines, /^(?:pin(?:out|s)?|pin\s+guidance)\s*[:\-]\s*/i),
    advantages: labelledLine(lines, /^(?:advantages?|benefits?|strengths?)\s*[:\-]\s*/i),
    limitations: labelledLine(lines, /^(?:disadvantages?|limitations?|drawbacks?)\s*[:\-]\s*/i),
    realWorldUses: labelledLine(lines, /^(?:real[ -]?world uses?|uses?|applications?)\s*[:\-]\s*/i),
    integrationContext: labelledLine(lines, /^(?:circuit integration|operational context|system context|integration)\s*[:\-]\s*/i),
  };
}

function parseObjectAnalysis(text: string) {
  const readableText = withoutMarkdownFences(text);
  if (!readableText) throw new Error("Vision response was empty");
  const parsed = extractJsonRecord(readableText) ?? mapReadableGeminiText(readableText);
  const title = boundedText(parsed.title ?? parsed.name ?? parsed.identification, "Gemini visual analysis", 110);
  const objectType = boundedText(parsed.objectType ?? parsed.object_type ?? parsed.type ?? parsed.category, "Visible object or component", 140);
  const summary = boundedText(parsed.summary ?? parsed.description ?? parsed.analysis, "Gemini returned a concise visual analysis. Verify visible markings before acting.", 800);
  const category = normalizedCategory(parsed.objectCategory ?? parsed.object_category ?? parsed.category, title, objectType);
  const visibleDetails = normalizedVisibleDetails(parsed.visibleDetails ?? parsed.visible_details ?? parsed.details ?? parsed.observations ?? parsed.specifications, summary);
  const pinGuidance = category === "electronics" ? normalizedPinGuidance(parsed.pinGuidance ?? parsed.pin_guidance ?? parsed.pins ?? parsed.pinout) : [];
  const verificationSteps = textList(parsed.verificationSteps ?? parsed.verification_steps ?? parsed.nextSteps, 4, 260);
  return componentAnalysis.parse({
    analysisSource: "ai",
    objectCategory: category,
    title,
    objectType,
    confidence: normalizedConfidence(parsed.confidence),
    summary,
    visibleDetails,
    pinGuidance,
    technicalOrGeneralDetails: boundedText(parsed.technicalOrGeneralDetails ?? parsed.technical_details ?? parsed.generalDetails ?? parsed.details ?? parsed.description, "Consult reliable documentation for exact specifications.", 1000),
    advantages: technicalPoints(parsed.advantages ?? parsed.benefits ?? parsed.strengths, "No specific advantage was stated in the live analysis.", 4),
    limitations: technicalPoints(parsed.limitations ?? parsed.disadvantages ?? parsed.drawbacks, "No specific limitation was stated in the live analysis.", 4),
    realWorldUses: technicalPoints(parsed.realWorldUses ?? parsed.real_world_uses ?? parsed.uses ?? parsed.applications, "No specific application was stated in the live analysis.", 4),
    integrationContext: boundedText(parsed.integrationContext ?? parsed.integration_context ?? parsed.circuitIntegration ?? parsed.operationalContext ?? parsed.systemContext, "The live analysis did not provide a specific circuit or system context.", 700),
    referenceSearchTerm: boundedText(parsed.referenceSearchTerm ?? parsed.reference_search_term ?? title, title, 180),
    verificationSteps: verificationSteps.length ? verificationSteps : ["Compare visible markings and distinctive features with a reliable official or expert reference."],
    safetyNote: boundedText(parsed.safetyNote ?? parsed.safety_note, "Verify the identification and exact specifications through reliable documentation before making safety-critical decisions.", 300),
  });
}

function extractImageBytes(imageDataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "Use a JPG, PNG, or WebP image." });
  return { mimeType: match[1], base64Data: match[2] };
}

function readGeminiText(payload: unknown) {
  if (!isRecord(payload)) return "";
  const topLevelText = [payload.output_text, payload.outputText, payload.text].map(cleanText).filter(Boolean);
  const candidateText = Array.isArray(payload.candidates) ? payload.candidates.flatMap(candidate => {
    if (!isRecord(candidate) || !isRecord(candidate.content) || !Array.isArray(candidate.content.parts)) return [];
    return candidate.content.parts.map(part => isRecord(part) ? cleanText(part.text) : "").filter(Boolean);
  }) : [];
  return [...topLevelText, ...candidateText].join("\n").trim();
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
        systemInstruction: { parts: [{ text: "You are a cautious universal visual-analysis assistant for engineering students. Analyze electronics, vehicles, plants, devices, or general objects only from visible evidence. Return concise JSON with title, objectType, objectCategory, confidence, summary, visibleDetails, pinGuidance, technicalOrGeneralDetails, advantages, limitations, realWorldUses, integrationContext, referenceSearchTerm, verificationSteps, and safetyNote. Advantages, limitations, uses, and integrationContext must be helpful for the identified item; for non-electronic items explain operational or system context rather than a circuit. If a field is uncertain, state the uncertainty rather than inventing facts. Never identify people or infer sensitive traits." }] },
        contents: [{ role: "user", parts: [{ text: `Analyze the uploaded object. ${hint}` }, { inlineData: { mimeType, data: base64Data } }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.15, maxOutputTokens: 3600 },
      }),
      signal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
    });
  } catch {
    throw safeGeminiError("Live Google Gemini visual analysis could not be reached. Please retry in a moment; your image was not saved.");
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw safeGeminiError("Live Google Gemini returned an unreadable server response. Please retry in a moment; your image was not saved.");
  }
  if (!response.ok) throw safeGeminiError("Live Google Gemini visual analysis did not complete. Please retry in a moment; your image was not saved.");
  const text = readGeminiText(payload);
  if (!text) throw safeGeminiError("Live Google Gemini returned no readable analysis. Please retry with a clear, close-up image; your image was not saved.");
  return text;
}

/** Authenticated, no-persistence direct Google Gemini Vision endpoint for electronics and general objects. */
export const componentScannerRouter = router({
  analyze: protectedProcedure.input(componentScanInput).output(componentAnalysis).mutation(async ({ input }) => {
    const clues = [input.hint, input.fileName].filter(Boolean).join(" ");
    const hint = clues ? `The user supplied these unverified clues: “${clues}”. Treat them as unverified context only.` : "No optional context was supplied.";
    try {
      return parseObjectAnalysis(await requestGoogleGeminiVision(input.imageDataUrl, hint));
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw safeGeminiError("Live Google Gemini returned a response that could not be prepared. Please retry with a clear, close-up image; your image was not saved.");
    }
  }),
});

export { componentAnalysis, componentScanInput };
