import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const resourceCard = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");

describe("palette-only refinement", () => {
  it("uses richer slate surfaces and a blue-to-indigo hero without changing page structure", () => {
    expect(styles).toContain("linear-gradient(135deg, #f8fafc 0%, #e2e8f0 56%, #cbd5e1 100%)");
    expect(styles).toContain("background: linear-gradient(90deg, #1e40af 0%, #312e81 100%)");
    expect(home).toContain('className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100"');
  });

  it("keeps crisp white cards and the established lift and shadow interactions", () => {
    expect(styles).toContain(".premium-card { border: 1px solid #e2e8f0; background: #ffffff");
    expect(styles).toContain(".premium-card:hover { transform: translateY(-6px)");
    expect(styles).toContain(".branch-card:hover .branch-card__photo { transform: scale(1.07)");
    expect(resourceCard).toContain("bg-white rounded-xl p-5 shadow-md hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 border border-slate-200");
  });
});
