import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const styles = readFileSync(resolve(import.meta.dirname, "../client/src/index.css"), "utf8");

describe("root design-system token override", () => {
  it("defines the requested premium slate, indigo, deep-text, and white-card root tokens", () => {
    expect(styles).toContain("--background: #f8fafc");
    expect(styles).toContain("--primary: #4f46e5");
    expect(styles).toContain("--foreground: #0f172a");
    expect(styles).toContain("--body-text: #475569");
    expect(styles).toContain("--card: #ffffff");
    expect(styles).toContain("--card-foreground: #0f172a");
  });

  it("maps semantic component colors and keeps readable default type in both themes", () => {
    expect(styles).toContain("--color-background: var(--background)");
    expect(styles).toContain("--color-primary: var(--primary)");
    expect(styles).toContain("--color-card: var(--card)");
    expect(styles).toContain("h1, h2, h3, h4, h5, h6 { color: var(--heading); }");
    expect(styles).toContain("p { color: var(--body-text); }");
    expect(styles).toContain("--heading: #f8fafc");
    expect(styles).toContain("--body-text: #cbd5e1");
  });
});
