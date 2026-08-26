import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const catalogue = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Resources.tsx"), "utf8");
const card = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");
const command = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/GlobalCommandPalette.tsx"), "utf8");
const requestDialog = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/MaterialRequestDialog.tsx"), "utf8");
const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const db = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");
const studentRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/student.ts"), "utf8");

describe("performance and discovery UX", () => {
  it("debounces catalogue input for 300 ms and retains bounded 12-item incremental loading", () => {
    expect(catalogue).toContain("window.setTimeout");
    expect(catalogue).toContain("}, 300)");
    expect(catalogue).toContain("const PAGE_SIZE = 12");
    expect(catalogue).toContain("pageSize: PAGE_SIZE");
    expect(catalogue).toContain("Load next {PAGE_SIZE}");
    expect(catalogue).toContain("staleTime: 30_000");
  });

  it("adds resource badges plus protected material request persistence", () => {
    expect(card).toContain("deriveResourceTags");
    expect(card).toContain('"PYQ"');
    expect(card).toContain('"Handwritten"');
    expect(card).toContain('"Lab Manual"');
    expect(db).toContain('AS "tags"');
    expect(db).toContain("export async function createMaterialRequest");
    expect(studentRouter).toContain("requestMaterial: protectedProcedure");
    expect(requestDialog).toContain("Request missing material");
  });

  it("mounts a global Ctrl/Cmd+K command palette and explicit dark root surfaces", () => {
    expect(command).toContain("event.metaKey || event.ctrlKey");
    expect(command).toContain('event.key.toLowerCase() === "k"');
    expect(app).toContain("<GlobalCommandPalette />");
    expect(catalogue).toContain("dark:bg-gray-900");
    expect(requestDialog).toContain("dark:bg-gray-800");
  });
});
