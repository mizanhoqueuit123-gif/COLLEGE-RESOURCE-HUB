import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const resourceCard = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");
const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");

describe("markup-level visual correction", () => {
  it("applies explicit soft-gradient page surfaces in rendered homepage markup", () => {
    expect(home).toContain('site-shell min-h-screen overflow-hidden bg-slate-100 text-slate-900');
    expect(home).toContain('className="min-h-screen bg-slate-100"');
    expect(styles).toContain("--background: #f1f5f9");
    expect(styles).toContain("--card: #ffffff");
  });

  it("uses the exact requested elevated stat and resource-card utility classes", () => {
    expect(home).toContain('bg-white rounded-2xl shadow-lg border border-slate-100 p-6 flex flex-col items-center justify-center hover:-translate-y-1 transition-all');
    expect(resourceCard).toContain('bg-white rounded-xl p-5 shadow-md hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 border border-slate-200');
  });
});
