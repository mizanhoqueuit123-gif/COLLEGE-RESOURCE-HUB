import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const homeSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");

describe("scalable branch-first homepage", () => {
  it("routes branch cards into isolated catalogue filters", () => {
    expect(homeSource).toContain("`/resources?branch=${branch.slug}&scope=branch`");
    expect(homeSource).toContain('title="Explore resources by branch"');
  });

  it("keeps only a capped recent row and omits unbounded homepage resource sections", () => {
    expect(homeSource).toContain("data.recent.slice(0, 4)");
    expect(homeSource).toContain("flex snap-x gap-4 overflow-x-auto");
    expect(homeSource).not.toContain("data?.popular");
    expect(homeSource).not.toContain("data?.important");
  });

  it("uses mobile-first containment before expanding branch and recent layouts at larger breakpoints", () => {
    expect(homeSource).toContain('grid gap-4 sm:grid-cols-2 lg:grid-cols-3');
    expect(homeSource).toContain('min-w-[17rem] snap-start lg:min-w-0');
    expect(homeSource).toContain('lg:grid lg:grid-cols-4 lg:overflow-visible');
  });
});
