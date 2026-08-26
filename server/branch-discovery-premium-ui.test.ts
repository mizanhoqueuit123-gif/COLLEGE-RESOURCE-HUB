import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");

describe("premium branch discovery", () => {
  it("enters the catalogue through an explicit scoped-branch route", () => {
    expect(home).toContain('href={`/resources?branch=${branch.slug}&scope=branch`}');
    expect(home).toContain("Focused view");
    expect(home).toContain("branchVisuals");
  });

  it("defines low-opacity discipline-specific technical patterns on a readable glass card surface", () => {
    for (const code of ["cse", "it", "ee", "ece", "aeie", "ce"]) expect(styles).toContain(`.branch-card--${code}`);
    expect(styles).toContain(".branch-card::before");
    expect(styles).toContain(".branch-card::after");
    expect(styles).toContain(".branch-card__icon");
    expect(styles).toContain("focus-visible:ring-blue-500");
  });
});
