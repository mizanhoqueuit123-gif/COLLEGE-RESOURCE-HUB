import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(import.meta.dirname, "../client/index.html"), "utf8");
const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const catalogue = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Resources.tsx"), "utf8");
const card = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");

describe("premium public visual system", () => {
  it("loads Inter and provides off-white, indigo-tech, glass, spacing, and motion foundation tokens", () => {
    expect(indexHtml).toContain("family=Inter");
    for (const selector of [".site-shell", ".glass-navbar", ".glass-surface", ".premium-card", ".premium-button"]) expect(styles).toContain(selector);
    expect(styles).toContain("backdrop-filter: blur(18px)");
    expect(styles).toContain("background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 48%, #eef2ff 100%) fixed");
    expect(styles).toContain("transition: transform 300ms var(--ease-out)");
    expect(styles).toContain("prefers-reduced-motion: no-preference");
  });

  it("applies the premium public shell and elevated resource-card presentation across public views", () => {
    expect(home).toContain('className="site-shell min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-slate-100 to-indigo-50 text-slate-900"');
    expect(catalogue).toContain('className="site-shell catalogue-shell min-h-screen text-slate-900"');
    expect(card).toContain('className="premium-card group relative overflow-hidden bg-white rounded-xl p-5 shadow-md hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 border border-slate-200"');
    expect(card).toContain("glass-surface col-span-full rounded-2xl");
  });
});
