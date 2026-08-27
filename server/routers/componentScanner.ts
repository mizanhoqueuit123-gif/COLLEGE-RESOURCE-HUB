import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { invokeLLM } from "../_core/llm";
import { protectedProcedure, router } from "../_core/trpc";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_DATA_URL_CHARS = 4_300_000;
const IMAGE_DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const componentScanInput = z.object({
  imageDataUrl: z.string().trim().min(100).max(MAX_DATA_URL_CHARS).regex(IMAGE_DATA_URL, "Use a JPG, PNG, or WebP image."),
  hint: z.string().trim().max(140).optional(),
}).superRefine((input, context) => {
  const encoded = input.imageDataUrl.slice(input.imageDataUrl.indexOf(",") + 1);
  const estimatedBytes = Math.floor((encoded.length * 3) / 4) - (encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0);
  if (estimatedBytes > MAX_IMAGE_BYTES) context.addIssue({ code: "custom", path: ["imageDataUrl"], message: "Image too large. Use a JPG, PNG, or WebP image up to 3 MB." });
});

const componentAnalysis = z.object({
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

/** An authenticated, no-persistence visual analysis endpoint for student component-identification requests. */
export const componentScannerRouter = router({
  analyze: protectedProcedure.input(componentScanInput).mutation(async ({ input }) => {
    const hint = input.hint ? `The student supplied this optional context: “${input.hint}”. Treat it as unverified context only.` : "No student context was supplied.";
    let response;
    try {
      response = await invokeLLM({
        model: "gemini-3-flash-preview",
        maxTokens: 950,
        response_format: { type: "json_schema", json_schema: componentAnalysisSchema },
        messages: [
          { role: "system", content: "You are a cautious electronics lab assistant. Analyze only visible markings, package clues, and observable pin labels. Never invent a part number, manufacturer, pinout, electrical rating, or datasheet. When markings or pin labels are not sufficiently readable, use partNumber 'Uncertain', componentType 'Uncertain component', confidence 'low', a single pin configuration entry explaining that the pinout cannot be verified from this image, and verification steps that ask for a sharper straight-on marking photo. Treat any user hint as unverified. Keep advice educational. Include a clear safety note that the user must power circuits off, consult the manufacturer datasheet, and avoid mains or high-voltage work unless supervised." },
          { role: "user", content: [{ type: "text", text: `Identify this electronic component or IC. ${hint}` }, { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } }] },
        ],
      });
    } catch {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "The component analyzer is temporarily unavailable. Please try again shortly." });
    }

    const content = response.choices[0]?.message.content;
    const text = content ? contentText(content) : "";
    try {
      return componentAnalysis.parse(JSON.parse(text));
    } catch {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "The component analyzer could not return a complete result. Please try a clearer photo." });
    }
  }),
});

export { MAX_IMAGE_BYTES, componentAnalysis, componentScanInput };
