import { z } from "zod";
import { getPublicHomeData } from "../db";
import { publicProcedure, router } from "../_core/trpc";

const message = z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1200) });
const academicSystemInstruction = `You are the UIT Resource Hub academic assistant for University Institute of Technology, The University of Burdwan. Help students discover and use approved study materials, understand the platform, and form good study habits. Be concise, factual, and supportive. Do not invent resource availability, official university policies, grades, or answers to active assessments. Direct students to the catalogue, filters, resource requests, and administrator when appropriate. Do not request passwords, private files, personal data, or API keys.`;

function readOutput(payload: unknown) {
  const data = payload as { output_text?: unknown; outputText?: unknown; candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; steps?: Array<{ content?: Array<{ type?: string; text?: string }> }> };
  if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  if (typeof data.outputText === "string" && data.outputText.trim()) return data.outputText.trim();
  const candidateText = data.candidates?.flatMap(candidate => candidate.content?.parts ?? []).map(part => part.text?.trim()).filter((text): text is string => Boolean(text)).join("\n");
  if (candidateText) return candidateText;
  const stepText = data.steps?.flatMap(step => step.content ?? []).filter(item => item.type === "text" && typeof item.text === "string").map(item => item.text!.trim()).filter(Boolean).join("\n");
  return stepText || null;
}

export const assistantRouter = router({
  chat: publicProcedure.input(z.object({ messages: z.array(message).min(1).max(12) })).mutation(async ({ input }) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return { configured: false, reply: "The academic assistant is ready, but Gemini has not been configured yet. Please ask the platform administrator to add the GEMINI_API_KEY." };
    const home = await getPublicHomeData();
    const context = `Platform snapshot: ${home.stats.resources} approved resources across ${home.stats.branches} active branches. Available branch codes: ${home.branches.map(branch => branch.code).join(", ") || "not yet configured"}.`;
    const contents = input.messages.map(entry => ({ role: entry.role === "assistant" ? "model" : "user", parts: [{ text: entry.content }] }));
    let response: Response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify({ systemInstruction: { parts: [{ text: `${academicSystemInstruction}\n\n${context}` }] }, contents, generationConfig: { temperature: 0.35, maxOutputTokens: 500 } }), signal: AbortSignal.timeout(20_000) });
    } catch {
      throw new Error("The academic assistant could not reach Gemini. Please try again shortly.");
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = payload && typeof payload === "object" && "error" in payload ? (payload as { error?: { message?: string } }).error?.message : undefined;
      throw new Error(detail || "Gemini could not complete the response. Please try again shortly.");
    }
    const reply = readOutput(payload);
    if (!reply) throw new Error("Gemini returned no readable response. Please try again.");
    return { configured: true, reply };
  }),
});
