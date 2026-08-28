import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const recentResources = Array.from({ length: 6 }, (_, index) => ({
  id: index + 1,
  title: `Recent resource ${index + 1}`,
  slug: `recent-resource-${index + 1}`,
  description: null,
  academicYear: "2025-26",
  viewCount: 0,
  downloadCount: 0,
  isImportant: false,
  createdAt: "2026-08-25T00:00:00.000Z",
  branchCode: "AEIE",
  subjectName: "Control Systems",
  subjectCode: null,
  semesterLabel: "5th Semester",
  studyYearLabel: "3rd Year",
  resourceTypeName: "Notes",
}));

vi.mock("@/const", () => ({ startLogin: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false, logout: vi.fn() }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/components/PwaInstallPrompt", () => ({ usePwaInstall: () => ({ isInstalled: false, canInstall: false, promptInstall: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { public: { home: { useQuery: () => ({ isLoading: false, data: {
  stats: { branches: 6, semesters: 8, subjects: 252, resources: 6 },
  branches: [
    { id: 1, code: "CSE", name: "Computer Science & Engineering", slug: "cse", resourceCount: 2, subjectCount: 42 },
    { id: 5, code: "AEIE", name: "Applied Electronics & Instrumentation Engineering", slug: "aeie", resourceCount: 4, subjectCount: 42 },
  ],
  years: [], recent: recentResources, announcements: [], disclaimer: null,
} }) } } } }));
vi.mock("@/components/public/ResourceCard", () => ({
  ResourceCard: ({ resource }: { resource: { id: number; title: string } }) => React.createElement("article", { "data-recent-card": resource.id }, resource.title),
  ResourceEmpty: ({ label }: { label?: string }) => React.createElement("div", null, label),
}));
vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => React.createElement("a", { href, ...props }, children),
  useLocation: () => ["/", vi.fn()],
}));

import Home from "../client/src/pages/Home";

const homeSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");

describe("rendered scalable homepage", () => {
  it("renders branch-first links and caps the recently approved output at four resources", () => {
    const markup = renderToStaticMarkup(React.createElement(Home));
    expect(markup).toContain("Explore resources by branch");
    expect(homeSource).toContain('onClick={installApp}');
    expect(homeSource).toContain('isInstalled ? "App already installed" : "Install App"');
    expect(homeSource).toContain('href="#about"');
    expect(markup).toContain('href="/resources?branch=cse&amp;scope=branch"');
    expect(markup).toContain('href="/resources?branch=aeie&amp;scope=branch"');
    expect(markup.match(/data-recent-card/g)).toHaveLength(4);
    expect(markup).not.toContain("Popular resources");
    expect(markup).not.toContain("Important questions");
    expect(markup).toContain("No new announcements at this time.");
    expect(markup).not.toContain("Newly approved resources will appear here automatically.");
  });
});
