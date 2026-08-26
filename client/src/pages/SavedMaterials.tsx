import DashboardLayout from "@/components/DashboardLayout";
import { ResourceCard, ResourceEmpty } from "@/components/public/ResourceCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { trpc } from "@/lib/trpc";
import { BookmarkCheck, Search } from "lucide-react";
import { Link } from "wouter";

export default function SavedMaterials() {
  usePageMeta({ title: "Saved Materials | UIT Resource Hub", description: "Your saved UIT academic resources.", noIndex: true });
  const { user } = useAuth();
  const saved = trpc.student.bookmarks.useQuery(undefined, { enabled: Boolean(user) });
  return <DashboardLayout hideAdminNavigation><div className="mx-auto max-w-6xl pb-10"><div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-7 dark:border-gray-700 sm:flex-row sm:items-end"><div><p className="blueprint-kicker">Personal library</p><h1 className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-white">Saved Materials</h1><p className="mt-2 text-sm text-slate-600 dark:text-gray-300">Keep approved notes, question papers, and study material ready for later.</p></div><Button asChild variant="outline" className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"><Link href="/resources"><Search className="mr-2" size={16} />Browse catalogue</Link></Button></div>{saved.isLoading ? <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div className="h-72 animate-pulse rounded-xl bg-white shadow-md dark:bg-gray-800" key={index} />)}</div> : saved.data?.length ? <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{saved.data.map(resource => <ResourceCard key={resource.id} resource={resource} />)}</div> : <div className="mt-8"><ResourceEmpty label="You have not saved any materials yet." /><div className="mt-5 text-center"><Link href="/resources" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200"><BookmarkCheck size={16} />Find resources to save</Link></div></div>}</div></DashboardLayout>;
}
