import { ResourceCard, ResourceEmpty } from "@/components/public/ResourceCard";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import { ArrowLeft, LockKeyhole, Search, SlidersHorizontal } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PublicBreadcrumb } from "@/components/PublicBreadcrumb";
import { ResourceCardSkeleton } from "@/components/PublicSkeletons";
import { PublicFooter } from "@/components/PublicFooter";

export default function Resources() {
  usePageMeta({ title: "Browse approved academic resources | UIT Resource Hub", description: "Search approved UIT academic resources by title, subject, branch, year, and semester.", jsonLd: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Approved academic resources", description: "Browsable approved academic resources from UIT Resource Hub." } });
  const [location, setLocation] = useLocation();
  const [filterParams, setFilterParams] = useState(() => new URLSearchParams(typeof window === "undefined" ? location.split("?")[1] || "" : window.location.search));
  useEffect(() => {
    const syncFromBrowserHistory = () => setFilterParams(new URLSearchParams(window.location.search));
    window.addEventListener("popstate", syncFromBrowserHistory);
    return () => window.removeEventListener("popstate", syncFromBrowserHistory);
  }, []);
  const initialQuery = filterParams.get("q") || "";
  const requestedReturnTo = filterParams.get("returnTo");
  const returnTo = requestedReturnTo && ["/profile", "/my-uploads", "/submit", "/dashboard"].includes(requestedReturnTo) ? requestedReturnTo : null;
  const branchSlug = filterParams.get("branch") || undefined;
  const isBranchScoped = filterParams.get("scope") === "branch" && Boolean(branchSlug);
  const yearParam = Number(filterParams.get("year"));
  const studyYearId = Number.isInteger(yearParam) && yearParam > 0 ? yearParam : undefined;
  const semesterParam = Number(filterParams.get("semester"));
  const semesterId = Number.isInteger(semesterParam) && semesterParam > 0 ? semesterParam : undefined;
  const subjectName = filterParams.get("subject") || undefined;
  const resourceTypeSlug = filterParams.get("type") || undefined;
  const requestedPage = Number(filterParams.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [query, setQuery] = useState(initialQuery);
  useEffect(() => { setQuery(initialQuery); }, [initialQuery]);
  const taxonomy = trpc.public.taxonomy.useQuery(undefined);
  const scopedBranch = taxonomy.data?.branches.find(branch => branch.slug === branchSlug);
  const resourceInput = useMemo(() => ({ query: initialQuery || undefined, branchSlug, studyYearId, semesterId, subjectName, resourceTypeSlug, page, pageSize: 12, order: "recent" as const }), [branchSlug, initialQuery, page, resourceTypeSlug, semesterId, studyYearId, subjectName]);
  const { data, isLoading } = trpc.public.resources.useQuery(resourceInput);
  const updateFilter = (key: string, value: string) => {
    if (isBranchScoped && key === "branch") return;
    const next = new URLSearchParams(filterParams);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setFilterParams(next);
    setLocation(`/resources${next.size ? `?${next.toString()}` : ""}`);
  };
  const clearFilters = () => {
    const next = new URLSearchParams();
    if (returnTo) next.set("returnTo", returnTo);
    setQuery("");
    setFilterParams(next);
    setLocation(`/resources${next.size ? `?${next.toString()}` : ""}`);
  };
  const search = (event: FormEvent) => { event.preventDefault(); updateFilter("q", query.trim()); };
  return (
    <div className="site-shell catalogue-shell min-h-screen text-slate-900">
      <header className="border-b border-blue-100 bg-[#062b6f] text-white"><div className="container flex min-h-16 items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><Link href={returnTo || "/"} className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold"><ArrowLeft size={16} /> <span className="hidden sm:inline">{returnTo ? "Back to workspace" : "Hub"}</span></Link><PublicBreadcrumb dark items={[{ label: "Catalogue", href: "/resources" }, ...(scopedBranch ? [{ label: scopedBranch.code, href: `/resources?branch=${scopedBranch.slug}&scope=branch` }] : []), ...(studyYearId ? [{ label: `Year ${studyYearId}` }] : []), ...(semesterId ? [{ label: `Semester ${semesterId}` }] : [])]} /></div><div className="flex shrink-0 items-center gap-2"><ThemeToggle darkSurface /><Link href="/submit" className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#062b6f] transition hover:bg-blue-50">Upload Notes</Link></div></div></header>
      <main className="container py-10 lg:py-14"><div className="mx-auto max-w-4xl"><p className="blueprint-kicker">Search interface 01</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#062b6f] sm:text-5xl">Find the right academic resource.</h1><p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">Search approved UIT materials by title, subject, code, and description. Results remain empty until content has been reviewed and published.</p>
        <form onSubmit={search} className="mt-8 flex rounded-2xl border border-blue-200 bg-white p-2 shadow-[0_18px_45px_-30px_rgba(15,55,130,.45)]"><Search className="ml-3 self-center text-blue-700" size={21} /><label className="sr-only" htmlFor="catalogue-search">Search resources</label><input id="catalogue-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by title, subject, or code" className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-slate-400" /><button className="rounded-xl bg-[#0b4eb3] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#062b6f] active:scale-[.97]">Search</button></form>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-slate-500">{isLoading ? "Loading approved resources…" : `${data?.items.length ?? 0} resource${(data?.items.length ?? 0) === 1 ? "" : "s"} found`}</p>{branchSlug || studyYearId || semesterId || subjectName || resourceTypeSlug ? <div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{branchSlug ? `Branch: ${branchSlug.toUpperCase()}` : null}{branchSlug && studyYearId ? " · " : null}{studyYearId ? `Year ${studyYearId}` : null}{semesterId ? ` · Semester ${semesterId}` : null}{subjectName ? ` · ${subjectName}` : null}{resourceTypeSlug ? ` · ${resourceTypeSlug.replace(/-/g, " ")}` : null}</span><button type="button" onClick={clearFilters} className="text-xs font-semibold text-blue-700">Clear filters</button></div> : null}</div><span className="inline-flex items-center gap-2 text-sm font-medium text-slate-500"><SlidersHorizontal size={16} /> Live filters</span></div>
        <div className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-white/85 p-4 shadow-[0_18px_40px_-36px_rgba(15,55,130,.45)] backdrop-blur-sm sm:grid-cols-2 xl:grid-cols-5">{isBranchScoped ? <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-cyan-50 px-3 py-2.5 text-sm text-slate-800"><p className="text-xs font-bold uppercase tracking-[.12em] text-blue-700">Active branch</p><div className="mt-2 flex items-center gap-2 font-semibold"><LockKeyhole size={15} className="text-[#0b4eb3]" /><span>{scopedBranch ? `${scopedBranch.code} · ${scopedBranch.name}` : branchSlug?.toUpperCase()}</span></div><p className="mt-1 text-[11px] leading-4 text-slate-500">Locked from branch discovery. Use Clear filters to browse all branches.</p></div> : <label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Branch<select value={branchSlug || ""} onChange={event => updateFilter("branch", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-slate-800"><option value="">All branches</option>{taxonomy.data?.branches.map(branch => <option key={branch.id} value={branch.slug}>{branch.code} · {branch.name}</option>)}</select></label>}<label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Study year<select value={studyYearId ? String(studyYearId) : ""} onChange={event => updateFilter("year", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-slate-800"><option value="">All study years</option>{taxonomy.data?.studyYears.map(year => <option key={year.id} value={year.id}>{year.label}</option>)}</select></label><label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Semester<select value={semesterId ? String(semesterId) : ""} onChange={event => updateFilter("semester", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-slate-800"><option value="">All semesters</option>{taxonomy.data?.semesters.map(semester => <option key={semester.id} value={semester.id}>{semester.label}</option>)}</select></label><label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Subject<select value={subjectName || ""} onChange={event => updateFilter("subject", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-slate-800"><option value="">All subjects</option>{taxonomy.data?.approvedSubjects.map(subject => <option key={subject.name.toLowerCase()} value={subject.name}>{subject.name}</option>)}</select><span className="mt-2 block text-[11px] font-normal normal-case leading-4 tracking-normal text-slate-400">Note: Only subjects with available resources appear in this list. If your subject is missing, it means no materials have been uploaded for it yet.</span></label><label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Document type<select value={resourceTypeSlug || ""} onChange={event => updateFilter("type", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-slate-800"><option value="">All types</option>{taxonomy.data?.resourceTypes.map(type => <option key={type.id} value={type.slug}>{type.name}</option>)}</select></label></div>
        <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{isLoading ? Array.from({ length: 6 }, (_, index) => <ResourceCardSkeleton key={index} />) : data?.items.length ? data.items.map(resource => <ResourceCard resource={resource} key={resource.id} />) : <ResourceEmpty label={initialQuery ? "No approved resources matched that search." : undefined} />}</section>
        {!isLoading && (page > 1 || data?.hasMore) ? <nav aria-label="Catalogue pagination" className="mt-8 flex items-center justify-between"><button type="button" disabled={page === 1} onClick={() => updateFilter("page", String(page - 1))} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {page}</span><button type="button" disabled={!data?.hasMore} onClick={() => updateFilter("page", String(page + 1))} className="rounded-xl bg-[#0b4eb3] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Next</button></nav> : null}
      </div></main><PublicFooter />
    </div>
  );
}
