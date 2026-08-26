import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");
const resourceCard = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");

describe("visible premium visual override", () => {
  it("uses a clearly visible slate-to-indigo global surface and sticky glass public navigation", () => {
    expect(css).toContain("linear-gradient(135deg, #f8fafc 0%, #e2e8f0 48%, #eef2ff 100%) fixed");
    expect(css).toContain("position: sticky !important");
    expect(css).toContain("z-index: 50 !important");
    expect(css).toContain("background: rgba(255,255,255,.78) !important");
    expect(css).toContain("backdrop-filter: blur(18px)");
  });

  it("enforces vibrant indigo accents and visibly elevated branch and resource cards", () => {
    expect(css).toContain("#4f46e5");
    expect(css).toContain("hover:shadow-2xl");
    expect(css).toContain("hover:-translate-y-1.5");
    expect(css).toContain("box-shadow: 0 25px 44px -13px");
    expect(resourceCard).toContain("rounded-2xl border border-slate-200 bg-white");
    expect(resourceCard).toContain("hover:-translate-y-1.5 hover:shadow-2xl");
  });
});
