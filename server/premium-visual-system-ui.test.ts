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
    expect(styles).toContain("background: linear-gradient(180deg, rgba(248,250,252,.6)");
    expect(styles).toContain("transition: transform 300ms var(--ease-out)");
    expect(styles).toContain("prefers-reduced-motion: no-preference");
  });

  it("applies the premium public shell and elevated resource-card presentation across public views", () => {
    expect(home).toContain('className="site-shell min-h-screen overflow-hidden text-slate-900"');
    expect(catalogue).toContain('className="site-shell catalogue-shell min-h-screen text-slate-900"');
    expect(card).toContain('className="premium-card group relative overflow-hidden rounded-2xl p-6 transition duration-300 ease-in-out hover:-translate-y-1"');
    expect(card).toContain("glass-surface col-span-full rounded-2xl");
  });
});
