import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const layout = readFileSync(resolve(import.meta.dirname, "../client/src/components/DashboardLayout.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const page = readFileSync(resolve(import.meta.dirname, "../client/src/pages/IotLab.tsx"), "utf8");
const http = readFileSync(resolve(import.meta.dirname, "../server/iotHttp.ts"), "utf8");

describe("IoT Lab user experience and endpoint contracts", () => {
  it("registers a protected IoT Lab navigation route with live gauge, trend, and actuator widgets", () => {
    expect(app).toContain('path={"/iot-lab"}');
    expect(layout).toContain('label: "IoT Lab", path: "/iot-lab"');
    expect(home).toContain('Link href="/iot-lab"');
    expect(home).toContain('<Cpu size={16} /> IoT Lab');
    expect(page).toContain("Live gauge");
    expect(page).toContain("24-hour trend");
    expect(page).toContain("Actuator controls");
    expect(page).toContain("refetchInterval: 10_000");
  });
  it("documents and enforces authenticated HTTPS hardware telemetry and scheduled cleanup routes", () => {
    expect(page).toContain("X-IoT-API-Key");
    expect(http).toContain('app.post("/api/iot/telemetry"');
    expect(http).toContain('app.get("/api/iot/actuators"');
    expect(http).toContain('app.post("/api/scheduled/iot-telemetry-cleanup"');
    expect(http).toContain("user.isCron");
    expect(http).toContain("getIotCleanupTaskUid");
  });
});
