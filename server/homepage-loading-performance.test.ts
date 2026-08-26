import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const db = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");

describe("homepage loading performance", () => {
  it("avoids unnecessary foreground refetches while branch media loads lazily", () => {
    expect(home).toContain("staleTime: 60_000");
    expect(home).toContain("refetchOnWindowFocus: false");
    expect(home).toContain('loading="lazy"');
    expect(home).toContain('decoding="async"');
  });

  it("loads independent public homepage query groups concurrently and omits unused study-year payload data", () => {
    expect(db).toContain("const [statsRows, branchRows, recent, announcementRows, disclaimerRows] = await Promise.all([");
    expect(db).not.toContain("const yearRows = await sql");
    expect(db).not.toContain("years: yearRows");
  });
});
