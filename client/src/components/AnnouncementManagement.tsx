import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { Bell, CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Draft = { title: string; description: string; isPublished: boolean };
const blankDraft = (): Draft => ({ title: "", description: "", isPublished: true });

export default function AnnouncementManagement() {
  const utils = trpc.useUtils();
  const announcements = trpc.management.announcements.useQuery();
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ id: number; title: string } | null>(null);
  const refresh = async () => { await Promise.all([announcements.refetch(), utils.public.home.invalidate()]); };
  const createAnnouncement = trpc.management.createAnnouncement.useMutation({
    onSuccess: async () => { await refresh(); setDraft(blankDraft()); toast.success("Announcement saved."); },
    onError: error => toast.error(error.message || "The announcement could not be saved."),
  });
  const updateAnnouncement = trpc.management.updateAnnouncement.useMutation({
    onSuccess: async () => { await refresh(); setEditingId(null); setDraft(blankDraft()); toast.success("Announcement updated."); },
    onError: error => toast.error(error.message || "The announcement could not be updated."),
  });
  const publishAnnouncement = trpc.management.publishAnnouncement.useMutation({
    onSuccess: async () => { await refresh(); toast.success("Announcement publication updated."); },
    onError: error => toast.error(error.message || "The announcement publication could not be updated."),
  });
  const removeAnnouncement = trpc.management.removeAnnouncement.useMutation({
    onSuccess: async () => { await refresh(); setRemoveTarget(null); toast.success("Announcement deleted."); },
    onError: error => toast.error(error.message || "The announcement could not be deleted."),
  });
  const isSaving = createAnnouncement.isPending || updateAnnouncement.isPending;
  const save = () => {
    const title = draft.title.trim(); const summary = draft.description.trim();
    if (title.length < 4 || summary.length < 8) { toast.error("Provide a title of at least 4 characters and a description of at least 8 characters."); return; }
    const input = { title, summary, body: summary, isPublished: draft.isPublished };
    if (editingId) updateAnnouncement.mutate({ id: editingId, ...input }); else createAnnouncement.mutate(input);
  };
  const edit = (item: { id: number; title: string; summary: string; isPublished: boolean }) => { setEditingId(item.id); setDraft({ title: item.title, description: item.summary, isPublished: item.isPublished }); };
  const cancelEdit = () => { setEditingId(null); setDraft(blankDraft()); };
  return <section className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="blueprint-kicker">Super-admin communications</p><h2 className="mt-2 font-display text-xl font-semibold text-[#062b6f]">Announcement management</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Write notices for the homepage, save them as drafts, publish them, or remove outdated messages.</p></div><span className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700"><Bell size={14} /> {announcements.data?.filter(item => item.isPublished).length ?? 0} published</span></div>
    <div className="mt-5 rounded-xl border border-indigo-100 bg-white p-4"><div className="grid gap-4 md:grid-cols-[.85fr_1.15fr]"><label className="text-sm font-semibold text-slate-700">Title<input value={draft.title} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} maxLength={220} placeholder="Library hours update" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label><label className="text-sm font-semibold text-slate-700">Description<Textarea value={draft.description} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))} maxLength={600} placeholder="Write a short notice for students." className="mt-2 min-h-20 text-sm" /></label></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><input checked={draft.isPublished} onChange={event => setDraft(current => ({ ...current, isPublished: event.target.checked }))} type="checkbox" className="h-4 w-4 rounded border-slate-300 text-[#0b4eb3]" /> Publish on the homepage now</label><div className="flex gap-2">{editingId ? <Button type="button" variant="outline" onClick={cancelEdit} disabled={isSaving}>Cancel</Button> : null}<Button type="button" onClick={save} disabled={isSaving} className="bg-[#0b4eb3] hover:bg-[#062b6f]"><Plus className="mr-2" size={16} />{isSaving ? "Saving…" : editingId ? "Save changes" : "Create announcement"}</Button></div></div></div>
    <div className="mt-5 space-y-3">{announcements.isLoading ? <p className="text-sm text-slate-500">Loading announcements…</p> : announcements.data?.length ? announcements.data.map(item => <article key={item.id} className="rounded-xl border border-indigo-100 bg-white p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-semibold text-slate-900">{item.title}</h3><span className={item.isPublished ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700" : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600"}>{item.isPublished ? "Published" : "Draft"}</span></div><p className="mt-2 text-sm leading-6 text-slate-600">{item.summary}</p></div><div className="flex shrink-0 flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={() => edit(item)} disabled={isSaving || publishAnnouncement.isPending || removeAnnouncement.isPending} className="border-blue-200 text-blue-700 hover:bg-blue-50"><Pencil className="mr-1.5" size={14} />Edit</Button><Button type="button" size="sm" variant="outline" onClick={() => publishAnnouncement.mutate({ id: item.id, isPublished: !item.isPublished })} disabled={isSaving || publishAnnouncement.isPending || removeAnnouncement.isPending} className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"><CheckCircle2 className="mr-1.5" size={14} />{item.isPublished ? "Unpublish" : "Publish"}</Button><Button type="button" size="sm" variant="outline" onClick={() => setRemoveTarget({ id: item.id, title: item.title })} disabled={isSaving || publishAnnouncement.isPending || removeAnnouncement.isPending} className="border-rose-200 text-rose-700 hover:bg-rose-50"><Trash2 className="mr-1.5" size={14} />Delete</Button></div></div></article>) : <p className="rounded-xl border border-dashed border-indigo-200 px-4 py-7 text-center text-sm text-slate-500">No announcements have been created yet.</p>}</div>
    <AlertDialog open={Boolean(removeTarget)} onOpenChange={open => { if (!open) setRemoveTarget(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this announcement?</AlertDialogTitle><AlertDialogDescription>“{removeTarget?.title}” will be removed from the dashboard and, if published, from the homepage. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={removeAnnouncement.isPending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={removeAnnouncement.isPending} onClick={() => { if (removeTarget) removeAnnouncement.mutate({ id: removeTarget.id }); }} className="bg-rose-600 hover:bg-rose-700">{removeAnnouncement.isPending ? "Deleting…" : "Delete announcement"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
