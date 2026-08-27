import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { rateLimit } from "express-rate-limit";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerLocalAuthRoutes } from "../localAuth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { listPublicSitemapResources } from "../db";
import { serveStatic, setupVite } from "./vite";
import { csrfProtection, issueCsrfToken } from "../security";
import { registerIotHttpRoutes } from "../iotHttp";

function procedureRateLimit(match: (path: string) => boolean, options: Parameters<typeof rateLimit>[0]) {
  const limiter = rateLimit(options);
  return (req: express.Request, res: express.Response, next: express.NextFunction) => match(req.path) ? limiter(req, res, next) : next();
}

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((_, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.use(issueCsrfToken);
  app.use("/dashboard", (_, res, next) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    next();
  });
  // Document bytes go directly to short-lived signed storage URLs; API requests carry metadata only.
  // Scanner images are transient base64 data URLs, so only that authenticated, rate-limited procedure receives a bounded larger parser.
  const defaultJsonParser = express.json({ limit: "1mb" });
  const scannerJsonParser = express.json({ limit: "8mb" });
  app.use((req, res, next) => (req.path.includes("/api/trpc/componentScanner.analyze") ? scannerJsonParser : defaultJsonParser)(req, res, next));
  app.use(express.urlencoded({ limit: "1mb", extended: true }));
  registerStorageProxy(app);
  registerIotHttpRoutes(app);
  app.use("/api/oauth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many authentication requests. Please wait and try again." } }));
  registerOAuthRoutes(app);
  app.use("/api/local-auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many sign-in attempts. Please wait and try again." } }));
  app.use("/api/local-auth", csrfProtection);
  registerLocalAuthRoutes(app);
  app.get("/robots.txt", (req, res) => {
    const origin = `${req.protocol}://${req.get("host")}`;
    res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
  });
  app.get("/sitemap.xml", async (req, res, next) => {
    try {
      const origin = `${req.protocol}://${req.get("host")}`;
      const resources = await listPublicSitemapResources();
      const locations = ["/", "/resources", ...resources.map(resource => `/resource/${encodeURIComponent(resource.slug)}`)];
      const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations.map((location, index) => `<url><loc>${origin}${location}</loc>${index > 1 ? `<lastmod>${new Date(resources[index - 2].updatedAt).toISOString()}</lastmod>` : ""}</url>`).join("")}</urlset>`;
      res.type("application/xml").send(xml);
    } catch (error) {
      next(error);
    }
  });
  app.use("/api/trpc", rateLimit({ windowMs: 15 * 60 * 1000, limit: 240, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many requests. Please wait and try again." } }));
  app.use("/api/trpc", procedureRateLimit(path => path.includes("public.resources"), { windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many catalogue searches. Please wait a minute and try again." } }));
  app.use("/api/trpc", procedureRateLimit(path => path.includes("student.createUploadSlot") || path.includes("student.submitResource"), { windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many upload requests. Please wait before trying again." } }));
  app.use("/api/trpc", procedureRateLimit(path => path.includes("assistant.chat"), { windowMs: 60 * 1000, limit: 12, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many chat messages. Please wait a minute and try again." } }));
  app.use("/api/trpc", procedureRateLimit(path => path.includes("componentScanner.analyze"), { windowMs: 60 * 1000, limit: 6, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many component scans. Please wait a minute and try again." } }));
  // Scanner requests use authenticated tRPC, a compact payload cap, and a dedicated 6/minute limit.
  // Skip only the cookie/header CSRF comparison here because mobile/PWA webviews can reject the
  // readable CSRF cookie; every other tRPC mutation remains CSRF-protected.
  app.use("/api/trpc", (req, res, next) => req.path.includes("componentScanner.analyze") ? next() : csrfProtection(req, res, next));
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
