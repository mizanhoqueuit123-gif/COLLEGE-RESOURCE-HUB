import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");

describe("visible layout color correction", () => {
  it("places the requested darker background and premium hero gradient classes directly in homepage markup", () => {
    expect(home).toContain('site-shell min-h-screen overflow-hidden bg-slate-100 text-slate-900');
    expect(home).toContain('className="min-h-screen bg-slate-100"');
    expect(home).toContain('blueprint-hero bg-gradient-to-br from-slate-900 via-indigo-900 to-blue-900 text-white');
    expect(home).toContain('className="relative -mt-1 border-b border-slate-200 bg-slate-100"');
  });

  it("keeps hero content explicitly light and leaves established interactive card classes untouched", () => {
    expect(home).toContain('text-white sm:text-5xl lg:text-7xl');
    expect(home).toContain('text-blue-100 sm:text-lg');
    expect(home).toContain('bg-white rounded-2xl shadow-lg border border-slate-100 p-6 flex flex-col items-center justify-center hover:-translate-y-1 transition-all');
  });
});
