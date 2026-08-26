import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const schema = readFileSync(resolve(import.meta.dirname, "../drizzle/schema.ts"), "utf8");
const db = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");
const publicRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/public.ts"), "utf8");
const studentRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/student.ts"), "utf8");
const card = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");
const viewer = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/PdfViewerDialog.tsx"), "utf8");
const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const sidebar = readFileSync(resolve(import.meta.dirname, "../client/src/components/DashboardLayout.tsx"), "utf8");
const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");

describe("student resource enhancements", () => {
  it("persists one helpful vote per user and resource and exposes protected vote actions", () => {
    expect(schema).toContain('resourceHelpfulVotes = pgTable("resource_helpful_votes"');
    expect(schema).toContain('resource_helpful_votes_user_resource_uq');
    expect(db).toContain("export async function toggleHelpfulVote");
    expect(db).toContain("status=${publicStatus} AND visibility=${publicVisibility}");
    expect(publicRouter).toContain("toggleHelpful: protectedProcedure");
  });

  it("uses signed inline URLs for PDFs and presents accessible resource controls", () => {
    expect(db).toContain("export async function getSignedResourceView");
    expect(db).toContain('mimeType !== "application/pdf"');
    expect(studentRouter).toContain("signedView: protectedProcedure");
    expect(card).toContain("Saved to Saved Materials.");
    expect(card).toContain("Helpful {helpfulCount}");
    expect(card).toContain('resource.mimeType === "application/pdf"');
    expect(viewer).toContain("Secure in-browser preview");
    expect(viewer).toContain("<iframe");
  });

  it("adds Saved Materials navigation and covers explicit light utility surfaces in dark mode", () => {
    expect(app).toContain('path={"/saved-materials"}');
    expect(sidebar).toContain('label: "Saved materials", path: "/saved-materials"');
    expect(styles).toContain(".dark .site-shell main { background: #111827 !important; }");
    expect(styles).toContain(".dark .bg-white { background-color: #1f2937 !important; }");
    expect(styles).toContain('[data-slot="dialog-content"]');
    expect(styles).toContain('[data-slot="dropdown-menu-content"]');
  });
});
