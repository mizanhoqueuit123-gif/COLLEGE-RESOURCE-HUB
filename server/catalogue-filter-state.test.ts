import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const catalogueSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Resources.tsx"), "utf8");

describe("public catalogue filter state", () => {
  it("keeps filter selections in immediate React state while synchronizing navigated URLs", () => {
    expect(catalogueSource).toContain("const [filterParams, setFilterParams] = useState");
    expect(catalogueSource).toContain("new URLSearchParams(window.location.search)");
    expect(catalogueSource).toContain("window.addEventListener(\"popstate\", syncFromBrowserHistory)");
    expect(catalogueSource).toContain("setFilterParams(next);");
    expect(catalogueSource).toContain("setLocation(`/resources${next.size ? `?${next.toString()}` : \"\"}`);");
  });

  it("wires every selector through the shared state-synchronized update path", () => {
    for (const key of ["branch", "year", "semester", "subject", "type"]) {
      expect(catalogueSource).toContain(`updateFilter(\"${key}\", event.target.value)`);
    }
    expect(catalogueSource).toContain("const resourceInput = useMemo");
    expect(catalogueSource).toContain("trpc.public.resources.useQuery(resourceInput)");
  });

  it("resets pagination for a changed filter and clears visible selections through the same state path", () => {
    expect(catalogueSource).toContain('if (key !== "page") next.delete("page");');
    expect(catalogueSource).toContain("const clearFilters = () =>");
    expect(catalogueSource).toContain("onClick={clearFilters}");
  });

  it("locks a homepage-scoped branch behind an explicit Active Branch panel and makes Clear filters reversible", () => {
    expect(catalogueSource).toContain('const isBranchScoped = filterParams.get("scope") === "branch" && Boolean(branchSlug);');
    expect(catalogueSource).toContain('if (isBranchScoped && key === "branch") return;');
    expect(catalogueSource).toContain("Active branch");
    expect(catalogueSource).toContain("Locked from branch discovery. Use Clear filters to browse all branches.");
    expect(catalogueSource).toContain("const next = new URLSearchParams();");
    expect(catalogueSource).toContain('setQuery("");');
  });

  it("explains why the dynamic Subject selector can omit subjects without available resources", () => {
    expect(catalogueSource).toContain("Note: Only subjects with available resources appear in this list. If your subject is missing, it means no materials have been uploaded for it yet.");
    expect(catalogueSource).toContain('text-[11px] font-normal normal-case leading-4 tracking-normal text-slate-400');
  });
});
