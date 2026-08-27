import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const html = readFileSync(resolve(import.meta.dirname, "../client/index.html"), "utf8");
const manifest = readFileSync(resolve(import.meta.dirname, "../client/public/manifest.webmanifest"), "utf8");
const worker = readFileSync(resolve(import.meta.dirname, "../client/public/sw.js"), "utf8");
const chatWidget = readFileSync(resolve(import.meta.dirname, "../client/src/components/AcademicChatWidget.tsx"), "utf8");
const assistantRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/assistant.ts"), "utf8");

describe("PWA and Gemini academic assistant", () => {
  it("registers installable PWA metadata and a service worker", () => {
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(manifest).toContain('"display": "standalone"');
    expect(manifest).toContain('"start_url": "/"');
    expect(worker).toContain('CACHE_NAME');
    expect(worker).toContain('self.addEventListener("fetch"');
    expect(app).toContain("<PwaInstallPrompt />");
  });

  it("mounts the floating chat UI and keeps Gemini credentials server-only", () => {
    expect(app).toContain("<AcademicChatWidget />");
    expect(chatWidget).toContain('fixed bottom-5 right-5');
    expect(chatWidget).toContain('aria-controls="academic-assistant-window"');
    expect(assistantRouter).toContain("process.env.GEMINI_API_KEY?.trim()");
    expect(assistantRouter).toContain('"x-goog-api-key": apiKey');
    expect(chatWidget).not.toContain("GEMINI_API_KEY");
  });

  it("returns a safe configuration message when the server credential is unavailable", async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const caller = appRouter.createCaller({ user: null } as any);
      await expect(caller.assistant.chat({ messages: [{ role: "user", content: "Can you help me find notes?" }] })).resolves.toMatchObject({ configured: false });
    } finally {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("returns a live, readable Gemini response through the public server procedure", async () => {
    const caller = appRouter.createCaller({ user: null } as any);
    const response = await caller.assistant.chat({ messages: [{ role: "user", content: "Where can I find approved study materials? Reply in one sentence." }] });
    expect(response.configured).toBe(true);
    expect(response.reply.length).toBeGreaterThan(5);
  }, 30_000);
});
