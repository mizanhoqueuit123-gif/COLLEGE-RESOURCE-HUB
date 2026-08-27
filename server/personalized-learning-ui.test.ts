import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { greetingName, welcomeGreeting } from "../client/src/lib/greeting";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const dashboard = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Dashboard.tsx"), "utf8");
const iotLab = readFileSync(resolve(import.meta.dirname, "../client/src/pages/IotLab.tsx"), "utf8");
const guide = readFileSync(resolve(import.meta.dirname, "../client/src/components/IotLearningGuide.tsx"), "utf8");
const splash = readFileSync(resolve(import.meta.dirname, "../client/src/components/WelcomeSplash.tsx"), "utf8");
const auth = readFileSync(resolve(import.meta.dirname, "../client/src/_core/hooks/useAuth.ts"), "utf8");
const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");

describe("personalized welcome and static IoT learning", () => {
  it("builds a safe user greeting with the required Explorer fallback", () => {
    expect(greetingName("  Mizan Hoque  ")).toBe("Mizan Hoque");
    expect(greetingName(undefined)).toBe("Explorer");
    expect(welcomeGreeting(null)).toBe("Welcome back, Explorer.");
  });

  it("adds dynamic protected-page greetings while retaining the existing auth hook implementation", () => {
    expect(dashboard).toContain("welcomeGreeting(user?.name)");
    expect(iotLab).toContain("welcomeGreeting(user?.name)");
    expect(auth).toContain("trpc.auth.me.useQuery");
    expect(auth).toContain("startLogin");
    expect(auth).toContain("logoutMutation");
  });

  it("mounts a lightweight global splash that respects reduced motion", () => {
    expect(app).toContain("<WelcomeSplash />");
    expect(splash).toContain("pointer-events-none");
    expect(splash).toContain("setTimeout");
    expect(styles).toContain("@keyframes welcome-splash-exit");
    expect(styles).toContain("prefers-reduced-motion: reduce");
  });

  it("keeps the IoT roadmap strictly frontend-static and links official simulations and documentation", () => {
    expect(iotLab).toContain("<IotLearningGuide />");
    expect(guide).toContain("Getting Started / Learn IoT");
    expect(guide).toContain("https://wokwi.com/projects/new/esp32");
    expect(guide).toContain("https://docs.wokwi.com/guides/esp32");
    expect(guide).toContain("https://docs.espressif.com/projects/arduino-esp32/en/latest/getting_started.html");
    expect(guide).toContain("https://docs.arduino.cc/learn/starting-guide/getting-started-arduino/");
    expect(guide).not.toContain("trpc.");
    expect(guide).not.toContain("useQuery");
    expect(guide).not.toContain("useMutation");
  });
});
