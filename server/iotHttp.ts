import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { getIotActuatorCommands, getIotCleanupTaskUid, pruneExpiredIotTelemetry, recordIotTelemetry } from "./iot";
import { sdk } from "./_core/sdk";

const telemetryPayload = z.object({ readings: z.array(z.object({ metric: z.string().trim().min(1).max(64), value: z.number().finite(), unit: z.string().trim().max(24).optional() })).min(1).max(20) });
const apiKeyFrom = (request: express.Request) => {
  const explicit = request.header("x-iot-api-key");
  if (explicit) return explicit.trim();
  const authorization = request.header("authorization");
  return authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
};

export function registerIotHttpRoutes(app: express.Express) {
  const hardwareLimit = rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Telemetry rate limit reached. Please retry shortly." } });
  app.post("/api/iot/telemetry", hardwareLimit, async (request, response) => {
    try {
      const input = telemetryPayload.parse(request.body);
      const result = await recordIotTelemetry(apiKeyFrom(request), input.readings);
      response.status(202).json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Telemetry could not be accepted.";
      const clientError = /API key|telemetry reading|required|Invalid/.test(message);
      response.status(clientError ? 401 : 400).json({ ok: false, error: clientError ? message : "Telemetry could not be accepted." });
    }
  });
  app.get("/api/iot/actuators", hardwareLimit, async (request, response) => {
    try {
      response.setHeader("Cache-Control", "no-store");
      response.json({ ok: true, ...(await getIotActuatorCommands(apiKeyFrom(request))) });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Actuator commands are unavailable.";
      response.status(401).json({ ok: false, error: /API key/.test(message) ? message : "Actuator commands are unavailable." });
    }
  });
  app.post("/api/scheduled/iot-telemetry-cleanup", async (request, response) => {
    try {
      const user = await sdk.authenticateRequest(request);
      const expectedTaskUid = await getIotCleanupTaskUid();
      if (!user.isCron || !user.taskUid || user.taskUid !== expectedTaskUid) return response.status(403).json({ error: "cron-only" });
      response.json({ ok: true, ...(await pruneExpiredIotTelemetry()) });
    } catch (error) {
      response.status(500).json({ error: error instanceof Error ? error.message : "Telemetry cleanup failed.", timestamp: new Date().toISOString() });
    }
  });
}
