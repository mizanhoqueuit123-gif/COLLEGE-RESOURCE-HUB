import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { commandKind } from "../client/src/components/AcademicChatWidget";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const prompt = readFileSync(resolve(import.meta.dirname, "../client/src/components/PwaInstallPrompt.tsx"), "utf8");
const sidebar = readFileSync(resolve(import.meta.dirname, "../client/src/components/ui/sidebar.tsx"), "utf8");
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
    expect(manifest).toContain('"scope": "/"');
    expect(manifest).toContain('"display_override"');
    expect(manifest).toContain('"sizes": "192x192"');
    expect(manifest).toContain('"sizes": "512x512"');
    expect(manifest).toContain('"type": "image/png"');
    expect(html).toContain('rel="apple-touch-icon" sizes="180x180"');
    expect(worker).toContain('CACHE_NAME = "uit-resource-hub-shell-v2"');
    expect(worker).toContain('self.addEventListener("fetch"');
    expect(worker).toContain('requestUrl.pathname.startsWith("/api/")');
    expect(worker).toContain('cache: "no-store"');
    expect(prompt).toContain('navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })');
    expect(prompt).toContain('beforeinstallprompt');
    expect(prompt).toContain('appinstalled');
    expect(prompt).toContain('promptInstall');
    expect(app).toContain("<PwaInstallPrompt>");
    expect(home).toContain('aria-controls="mobile-navigation"');
    expect(home).toContain('const closeMobileNavigation = (event: React.MouseEvent<HTMLElement>)');
    expect(home.match(/onClick={closeMobileNavigation}/g)?.length).toBeGreaterThanOrEqual(7);
    expect(home).toContain('href="/resources"');
    expect(home).toContain('href="/aeie-hub"');
    expect(home).toContain('href="/iot-lab"');
    expect(home).toContain('href="/component-scanner"');
    expect(home).toContain('href="/submit"');
    expect(home).toContain('h-[calc(100svh-4.7rem)] min-h-0 flex flex-col overflow-hidden');
    expect(home).toContain('overflow-y-auto overscroll-contain');
    expect(home).toContain('top-full z-[100001]');
    expect(home).toContain('pointer-events-auto absolute');
    expect(home).toContain('pointer-events-auto grid');
    expect(home).toContain('min-h-12');
    expect(sidebar).toContain('z-[99999] h-svh max-h-svh');
    expect(sidebar).toContain('pointer-events-auto flex h-full min-h-0');
    expect(sidebar).toContain('overflow-y-auto overscroll-contain');
    expect(sidebar).toContain('default: "h-11 text-sm"');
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
