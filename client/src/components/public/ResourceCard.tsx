import { ArrowUpRight, Bookmark, Eye, FileText, GraduationCap, Sparkles } from "lucide-react";
import { formatUploadTimestamp } from "@/lib/formatUploadTimestamp";
import { Link } from "wouter";

type Resource = {
  id: number; title: string; slug: string; description: string | null; academicYear: string; viewCount: number; downloadCount: number; isImportant: boolean; createdAt: Date | string;
  branchCode: string; subjectName: string; subjectCode: string; semesterLabel: string; studyYearLabel: string; resourceTypeName: string;
};

export function ResourceCard({ resource }: { resource: Resource | any }) {
  return (
    <article className="group relative overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white p-5 shadow-[0_12px_35px_-22px_rgba(15,23,42,.35)] transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_22px_45px_-25px_rgba(15,55,130,.38)]">
      <div className="absolute right-0 top-0 h-12 w-12 border-b border-l border-blue-100 bg-blue-50/70" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0b3b8c]"><FileText size={19} strokeWidth={1.8} /></div>
        {resource.isImportant ? <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-amber-700"><Sparkles size={11} /> Important</span> : null}
      </div>
      <div className="relative mt-5">
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-700">{resource.resourceTypeName}</p>
        <h3 className="mt-2 line-clamp-2 font-display text-lg font-semibold tracking-tight text-slate-950">{resource.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{resource.description || `${resource.subjectName} · ${resource.studyYearLabel}`}</p>
      </div>
      <div className="relative mt-5 flex flex-wrap gap-2 text-[11px] font-medium text-slate-600">
        <span className="rounded-md bg-slate-100 px-2 py-1">{resource.branchCode}</span><span className="rounded-md bg-slate-100 px-2 py-1">{resource.subjectCode}</span><span className="rounded-md bg-slate-100 px-2 py-1">{resource.semesterLabel}</span>
      </div>
      <p className="relative mt-4 text-xs font-medium text-slate-500">{formatUploadTimestamp(resource.createdAt)}</p>
      <div className="relative mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Eye size={14} /> {resource.viewCount} views</span>
        <Link href={`/resource/${resource.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b3b8c] transition group-hover:gap-2">Open <ArrowUpRight size={15} /></Link>
      </div>
    </article>
  );
}

export function ResourceEmpty({ label = "No approved resources are available yet." }: { label?: string }) {
  return <div className="col-span-full rounded-[1.4rem] border border-dashed border-slate-300 bg-white/75 px-6 py-10 text-center"><Bookmark className="mx-auto text-slate-300" size={25} /><p className="mt-3 font-medium text-slate-700">{label}</p><p className="mt-1 text-sm text-slate-500">Newly approved resources will appear here automatically.</p></div>;
}
