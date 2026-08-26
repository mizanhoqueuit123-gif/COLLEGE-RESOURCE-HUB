import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const themeContext = readFileSync(resolve(import.meta.dirname, "../client/src/contexts/ThemeContext.tsx"), "utf8");
const themeToggle = readFileSync(resolve(import.meta.dirname, "../client/src/components/ThemeToggle.tsx"), "utf8");
const skeletons = readFileSync(resolve(import.meta.dirname, "../client/src/components/PublicSkeletons.tsx"), "utf8");
const footer = readFileSync(resolve(import.meta.dirname, "../client/src/components/PublicFooter.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const catalogue = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Resources.tsx"), "utf8");
const detail = readFileSync(resolve(import.meta.dirname, "../client/src/pages/ResourceDetail.tsx"), "utf8");
const db = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");

describe("advanced public UX", () => {
  it("enables a persistent accessible light/dark toggle across public navigation", () => {
    expect(app).toContain("switchable");
    expect(themeContext).toContain("localStorage");
    expect(themeToggle).toContain("Switch to dark mode");
    expect(home).toContain("<ThemeToggle />");
    expect(catalogue).toContain("<ThemeToggle darkSurface />");
    expect(detail).toContain("<ThemeToggle darkSurface />");
  });

  it("uses shimmer skeletons and contextual breadcrumbs instead of blank public loading states", () => {
    expect(skeletons).toContain("ResourceCardSkeleton");
    expect(skeletons).toContain("ResourceDetailSkeleton");
    expect(skeletons).toContain("skeleton-shimmer");
    expect(catalogue).toContain("<ResourceCardSkeleton");
    expect(catalogue).toContain("<PublicBreadcrumb dark");
    expect(detail).toContain("<ResourceDetailSkeleton />");
    expect(detail).toContain("studyYear.label");
    expect(detail).toContain("semester.label");
  });

  it("bounds live-stat database work and provides a consistent support footer", () => {
    expect(db).toContain("const publicHomeCacheTtlMs = 60_000");
    expect(db).toContain("publicHomeCache.expiresAt > Date.now()");
    expect(home).toContain("refetchInterval: 60_000");
    expect(footer).toContain("Contact Admin");
    for (const page of [home, catalogue, detail]) expect(page).toContain("PublicFooter");
  });
});
