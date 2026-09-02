import { ArrowUpRight, Bookmark, BookmarkCheck, Eye, FileText, Heart, Sparkles } from "lucide-react";
import { formatUploadTimestamp } from "@/lib/formatUploadTimestamp";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import { useState } from "react";
import { toast } from "sonner";

type Resource = {
  id: number; title: string; slug: string; description: string | null; academicYear: string; mimeType?: string; signedUrl?: string; fileName?: string; tags?: string[]; viewCount: number; downloadCount: number; helpfulCount?: number; isBookmarked?: boolean; isHelpful?: boolean; isImportant: boolean; createdAt: Date | string;
  branchCode: string; subjectName: string; subjectCode: string; semesterLabel: string; studyYearLabel: string; resourceTypeName: string;
};

export function ResourceCard({ resource }: { resource: Resource | any }) {
  const { user } = useAuth();
  const [bookmarked, setBookmarked] = useState(Boolean(resource.isBookmarked));
  const [helpful, setHelpful] = useState(Boolean(resource.isHelpful));
  const [helpfulCount, setHelpfulCount] = useState(Number(resource.helpfulCount ?? 0));
  const utils = trpc.useUtils();
  const refreshEngagement = () => { void utils.public.resources.invalidate(); void utils.public.home.invalidate(); void utils.student.bookmarks.invalidate(); void utils.student.dashboard.invalidate(); };
  const bookmark = trpc.public.toggleBookmark.useMutation({
    onMutate: async () => {
      await utils.public.resources.cancel();
      const previous = bookmarked;
      setBookmarked(!previous);
      return { previous };
    },
    onSuccess: result => {
      if (!result || typeof result.bookmarked !== "boolean") throw new Error("The bookmark response was incomplete.");
      setBookmarked(result.bookmarked);
      refreshEngagement();
      toast.success(result.bookmarked ? "Saved to Saved Materials." : "Removed from Saved Materials.");
    },
    onError: (error, _input, context) => {
      if (context && typeof context.previous === "boolean") setBookmarked(context.previous);
      const raw = error instanceof Error ? error.message : "";
      const message = raw && !/transform response|not valid json|unexpected token/i.test(raw) ? raw : "Could not update this bookmark. Please try again.";
      toast.error(message);
    },
  });
  const helpfulVote = trpc.public.toggleHelpful.useMutation({
    onMutate: async () => {
      await utils.public.resources.cancel();
      const previous = { helpful, helpfulCount };
      setHelpful(!helpful);
      setHelpfulCount(Math.max(0, helpfulCount + (helpful ? -1 : 1)));
      return { previous };
    },
    onSuccess: result => {
      if (!result || typeof result.helpful !== "boolean" || !Number.isFinite(Number(result.helpfulCount))) throw new Error("The helpful response was incomplete.");
      setHelpful(result.helpful);
      setHelpfulCount(Number(result.helpfulCount));
      refreshEngagement();
      toast.success(result.helpful ? "Marked as helpful." : "Helpful vote removed.");
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        setHelpful(context.previous.helpful);
        setHelpfulCount(context.previous.helpfulCount);
      }
      const raw = error instanceof Error ? error.message : "";
      const message = raw && !/transform response|not valid json|unexpected token/i.test(raw) ? raw : "Could not update this helpful vote. Please try again.";
      toast.error(message);
    },
  });
  const requireStudent = (action: () => void) => { if (user) return action(); startLogin(`/resource/${resource.slug}`); };
  const resourceTags = deriveResourceTags(resource).slice(0, 3);
  return <article className="premium-card group relative overflow-hidden bg-white rounded-xl p-5 shadow-md hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 border border-slate-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
    <div className="absolute right-0 top-0 h-12 w-12 border-b border-l border-indigo-100 bg-indigo-50/65 dark:border-indigo-500/25 dark:bg-indigo-950/45" />
    <div className="relative flex items-start justify-between gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 shadow-sm dark:bg-indigo-950/60 dark:text-indigo-300"><FileText size={19} strokeWidth={1.8} /></div><div className="flex items-center gap-2">{resource.isImportant ? <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/45 dark:text-amber-200"><Sparkles size={11} /> Important</span> : null}<button type="button" aria-label={bookmarked ? "Remove bookmark" : "Save resource"} aria-pressed={bookmarked} onClick={() => requireStudent(() => bookmark.mutate({ resourceId: resource.id }))} disabled={bookmark.isPending} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-200">{bookmarked ? <BookmarkCheck size={17} className="fill-indigo-100 text-indigo-700 dark:fill-indigo-900 dark:text-indigo-300" /> : <Bookmark size={17} />}</button></div></div>
    <div className="relative mt-5"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-indigo-700 dark:text-indigo-300">{resource.resourceTypeName}</p><h3 className="mt-2 line-clamp-2 font-display text-lg font-semibold tracking-tight text-slate-950 dark:text-white">{resource.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500 dark:text-gray-300">{resource.description || `${resource.subjectName} · ${resource.studyYearLabel}`}</p></div>
    <div className="relative mt-5 flex flex-wrap gap-2 text-[11px] font-medium text-slate-600 dark:text-gray-300"><span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-gray-700">{resource.branchCode}</span><span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-gray-700">{resource.subjectCode}</span><span className="rounded-md bg-slate-100 px-2 py-1 dark:bg-gray-700">{resource.semesterLabel}</span></div>
    {resourceTags.length ? <div className="relative mt-3 flex flex-wrap gap-2">{resourceTags.map(tag => <span key={tag} className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.11em] ${tagTone(tag)}`}>{tag}</span>)}</div> : null}
    <p className="relative mt-4 text-xs font-medium text-slate-500 dark:text-gray-300">{formatUploadTimestamp(resource.createdAt)}</p>
    <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-gray-700"><span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-gray-300"><Eye size={14} /> {resource.viewCount} views</span><button type="button" onClick={() => requireStudent(() => helpfulVote.mutate({ resourceId: resource.id }))} disabled={helpfulVote.isPending} aria-pressed={helpful} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:text-gray-300 dark:hover:bg-rose-950/45 dark:hover:text-rose-200"><Heart size={14} className={helpful ? "fill-rose-500 text-rose-500" : ""} />Helpful {helpfulCount}</button></div>
    <div className="relative mt-3 flex items-center justify-between">{resource.mimeType === "application/pdf" && resource.signedUrl ? <div className="flex items-center gap-3"><a href={resource.signedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 transition hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200">View <ArrowUpRight size={15} /></a><a href={resource.signedUrl} download={resource.fileName || true} rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 transition hover:text-indigo-700 dark:text-gray-300 dark:hover:text-indigo-300">Download</a></div> : <Link href={`/resource/${resource.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 transition duration-300 group-hover:gap-2 group-hover:text-indigo-900 dark:text-indigo-300 dark:group-hover:text-indigo-200">Open <ArrowUpRight size={15} /></Link>}<Link href={`/resource/${resource.slug}`} className="text-xs font-semibold text-slate-600 transition hover:text-indigo-700 dark:text-gray-300 dark:hover:text-indigo-300">Details</Link></div>
  </article>;
}

export function ResourceEmpty({ label = "No approved resources are available yet." }: { label?: string }) { return <div className="glass-surface col-span-full rounded-2xl border border-dashed border-slate-300/90 px-6 py-12 text-center dark:border-gray-700 dark:bg-gray-800"><Bookmark className="mx-auto text-slate-300 dark:text-gray-600" size={25} /><p className="mt-3 font-medium text-slate-700 dark:text-white">{label}</p><p className="mt-1 text-sm text-slate-500 dark:text-gray-300">Newly approved resources will appear here automatically.</p></div>; }

function deriveResourceTags(resource: Resource) { const value = `${resource.title} ${resource.description || ""} ${resource.resourceTypeName}`.toLowerCase(); const inferred = [value.match(/\b(pyq|previous year|question paper)\b/) ? "PYQ" : null, value.includes("handwritten") ? "Handwritten" : null, value.includes("lab") ? "Lab Manual" : null, value.match(/\b(notes?|study material)\b/) ? "Notes" : null].filter(Boolean) as string[]; return Array.from(new Set([...(resource.tags || []), ...inferred])); }
function tagTone(tag: string) { const normalized = tag.toLowerCase(); if (normalized.includes("pyq") || normalized.includes("question")) return "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-200"; if (normalized.includes("hand")) return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-200"; if (normalized.includes("lab")) return "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-200"; return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"; }
