import { z } from "zod";
import { invokeLLM } from "../_core/llm";
import { protectedProcedure, router } from "../_core/trpc";

const MAX_ANALYSIS_PAYLOAD_CHARS = 6_800_000;
const IMAGE_DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const componentScanInput = z.object({
  imageDataUrl: z.string().trim().min(100).max(MAX_ANALYSIS_PAYLOAD_CHARS).regex(IMAGE_DATA_URL, "Use a JPG, PNG, or WebP image."),
  hint: z.string().trim().max(140).optional(),
});

const componentAnalysis = z.object({
  analysisSource: z.enum(["ai", "fallback"]),
  partNumber: z.string().trim().min(1).max(100),
  componentType: z.string().trim().min(1).max(120),
  confidence: z.enum(["high", "medium", "low"]),
  description: z.string().trim().min(1).max(700),
  pinConfiguration: z.array(z.object({ pin: z.string().trim().min(1).max(80), function: z.string().trim().min(1).max(240) })).min(1).max(20),
  workingPrinciple: z.string().trim().min(1).max(900),
  datasheetSearchTerm: z.string().trim().min(1).max(160),
  verificationSteps: z.array(z.string().trim().min(1).max(260)).min(1).max(4),
  safetyNote: z.string().trim().min(1).max(280),
});

const componentAnalysisSchema = {
  name: "electronic_component_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      partNumber: { type: "string" },
      componentType: { type: "string" },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      description: { type: "string" },
      pinConfiguration: { type: "array", items: { type: "object", properties: { pin: { type: "string" }, function: { type: "string" } }, required: ["pin", "function"], additionalProperties: false } },
      workingPrinciple: { type: "string" },
      datasheetSearchTerm: { type: "string" },
      verificationSteps: { type: "array", items: { type: "string" } },
      safetyNote: { type: "string" },
    },
    required: ["partNumber", "componentType", "confidence", "description", "pinConfiguration", "workingPrinciple", "datasheetSearchTerm", "verificationSteps", "safetyNote"],
    additionalProperties: false,
  },
} as const;

function contentText(content: string | Array<unknown>) {
  if (typeof content === "string") return content;
  return content.filter((item): item is { type: "text"; text: string } => typeof item === "object" && item !== null && "type" in item && (item as { type?: unknown }).type === "text" && "text" in item && typeof (item as { text?: unknown }).text === "string").map(item => item.text).join("\n");
}

function parseComponentAnalysis(text: string) {
  const unwrapped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(unwrapped) as Record<string, unknown>;
  return componentAnalysis.parse({ ...parsed, analysisSource: "ai" });
}

function fallbackAnalysis(hint?: string) {
  const normalizedHint = hint?.toLowerCase() ?? "";
  if (normalizedHint.includes("bc547")) {
    return componentAnalysis.parse({
      analysisSource: "fallback",
      partNumber: "BC547 reference example — not photo-verified",
      componentType: "NPN bipolar junction transistor (educational reference)",
      confidence: "low",
      description: "The visual analyzer is unavailable, so this is a BC547 learning reference based only on the typed context. It is not a photo identification.",
      pinConfiguration: [{ pin: "TO-92 leads", function: "BC547 lead order can vary by manufacturer and viewing orientation. Confirm the exact datasheet before wiring." }],
      workingPrinciple: "A BJT uses a small base current to control current through collector and emitter. The actual device characteristics depend on the verified part and manufacturer.",
      datasheetSearchTerm: "BC547 transistor manufacturer datasheet",
      verificationSteps: ["Read the complete package marking.", "Compare the package orientation with the manufacturer datasheet.", "Check pin order with a multimeter or transistor tester before connecting it."],
      safetyNote: "This is not a verified identification. Power circuits off and consult the manufacturer datasheet before wiring; do not use it for mains or high-voltage work.",
    });
  }
  if (normalizedHint.includes("lm35")) {
    return componentAnalysis.parse({
      analysisSource: "fallback",
      partNumber: "LM35 reference example — not photo-verified",
      componentType: "Analog temperature sensor (educational reference)",
      confidence: "low",
      description: "The visual analyzer is unavailable, so this is an LM35 learning reference based only on the typed context. It is not a photo identification.",
      pinConfiguration: [{ pin: "TO-92 leads", function: "LM35 lead order depends on package orientation; verify the exact manufacturer datasheet before applying power." }],
      workingPrinciple: "An LM35 family sensor produces an analog voltage proportional to temperature. Supply range, accuracy, and lead order must be confirmed from the verified datasheet.",
      datasheetSearchTerm: "LM35 temperature sensor manufacturer datasheet",
      verificationSteps: ["Read the complete package marking.", "Confirm package orientation against the manufacturer datasheet.", "Measure supply and output carefully on a low-voltage test setup."],
      safetyNote: "This is not a verified identification. Power circuits off and consult the manufacturer datasheet before wiring; do not use it for mains or high-voltage work.",
    });
  }
  return componentAnalysis.parse({
    analysisSource: "fallback",
    partNumber: "Uncertain component — fallback guidance",
    componentType: "Unverified electronic component",
    confidence: "low",
    description: "The visual analyzer could not return a complete response. This fallback is a safe guide only; it does not identify the photo.",
    pinConfiguration: [{ pin: "Pinout unverified", function: "Do not infer pin order from this fallback. Read the printed marking and compare the exact package with a manufacturer datasheet." }],
    workingPrinciple: "A component’s operating principle cannot be safely determined without a verified part marking and package orientation.",
    datasheetSearchTerm: "electronic component marking manufacturer datasheet",
    verificationSteps: ["Take a close, straight-on photo of the full printed marking.", "Search the exact marking with the package type and manufacturer when visible.", "Verify the pinout with the manufacturer datasheet before applying power."],
    safetyNote: "This is not a verified identification. Keep power off until the exact component and pinout are confirmed; avoid mains or high-voltage work unless supervised.",
  });
}

/** An authenticated, no-persistence visual analysis endpoint for student component-identification requests. */
export const componentScannerRouter = router({
  analyze: protectedProcedure.input(componentScanInput).mutation(async ({ input }) => {
    const hint = input.hint ? `The student supplied this optional context: “${input.hint}”. Treat it as unverified context only.` : "No student context was supplied.";
    try {
      const response = await invokeLLM({
        model: "gemini-3-flash-preview",
        maxTokens: 2400,
        response_format: { type: "json_schema", json_schema: componentAnalysisSchema },
        messages: [
          { role: "system", content: "You are a cautious electronics lab assistant. Analyze only visible markings, package clues, and observable pin labels. Never invent a part number, manufacturer, pinout, electrical rating, or datasheet. When markings or pin labels are not sufficiently readable, use partNumber 'Uncertain', componentType 'Uncertain component', confidence 'low', a single pin configuration entry explaining that the pinout cannot be verified from this image, and verification steps that ask for a sharper straight-on marking photo. Treat any user hint as unverified. Keep advice educational. Include a clear safety note that the user must power circuits off, consult the manufacturer datasheet, and avoid mains or high-voltage work unless supervised." },
          { role: "user", content: [{ type: "text", text: `Identify this electronic component or IC. ${hint}` }, { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } }] },
        ],
      });
      const content = response.choices[0]?.message.content;
      const text = content ? contentText(content) : "";
      return parseComponentAnalysis(text);
    } catch {
      return fallbackAnalysis(input.hint);
    }
  }),
});

export { componentAnalysis, componentScanInput };
