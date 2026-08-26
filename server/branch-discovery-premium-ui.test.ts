import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");

describe("premium branch discovery", () => {
  it("enters the catalogue through an explicit scoped-branch route", () => {
    expect(home).toContain('href={`/resources?branch=${branch.slug}&scope=branch`}');
    expect(home).toContain("Focused view");
    expect(home).toContain("branchImages");
  });

  it("uses optimized lazy-loaded photographic media with a dark overlay and high-contrast content", () => {
    for (const image of ["branch-cse", "branch-it", "branch-ee", "branch-ece", "branch-aeie", "branch-ce"]) expect(home).toContain(image);
    expect(home).toContain('loading="lazy"');
    expect(home).toContain('decoding="async"');
    expect(home).toContain('className="branch-card__photo"');
    expect(home).toContain('className="branch-card__overlay"');
    expect(home).toContain('text-white');
    expect(styles).toContain(".branch-card__photo");
    expect(styles).toContain(".branch-card__overlay");
    expect(styles).toContain("rgba(2, 13, 37, .88)");
    expect(styles).toContain(".branch-card__icon");
    expect(styles).toContain("focus-visible:ring-indigo-500");
  });
});
