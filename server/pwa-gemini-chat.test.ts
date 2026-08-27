import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { commandKind } from "../client/src/components/AcademicChatWidget";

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
    expect(chatWidget).toContain("UIT Quick Assistant");
    expect(chatWidget).toContain("Open Scanner");
    expect(chatWidget).toContain("Go to dashboard");
    expect(chatWidget).toContain("Turn on dark mode");
    expect(chatWidget).toContain("SpeechRecognition");
    expect(chatWidget).toContain("webkitSpeechRecognition");
    expect(chatWidget).toContain("runLocalCommand");
    expect(chatWidget).toContain('scanner: "/component-scanner"');
    expect(chatWidget).toContain('if (location.startsWith("/component-scanner")) return null');
    expect(assistantRouter).toContain("process.env.GEMINI_API_KEY?.trim()");
    expect(assistantRouter).toContain('"x-goog-api-key": apiKey');
    expect(chatWidget).not.toContain("GEMINI_API_KEY");
  });

  it("recognizes local quick commands without waiting for the academic chat service", () => {
    expect(commandKind("Turn on scanner")).toBe("scanner");
    expect(commandKind("Go to Dashboard")).toBe("dashboard");
    expect(commandKind("Browse notes")).toBe("catalogue");
    expect(commandKind("Upload notes")).toBe("upload");
    expect(commandKind("Turn on dark mode")).toBe("dark");
    expect(commandKind("Turn off dark mode")).toBe("light");
    expect(commandKind("Close panel")).toBe("close");
    expect(commandKind("Explain a PID controller")).toBeNull();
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
