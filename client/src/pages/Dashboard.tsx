import DashboardLayout from "@/components/DashboardLayout";
import AnnouncementManagement from "@/components/AnnouncementManagement";
import GlobalSettings from "@/components/GlobalSettings";
import TeamManagement from "@/components/TeamManagement";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { trpc } from "@/lib/trpc";
import { formatUploadTimestamp } from "@/lib/formatUploadTimestamp";
import { getUploadFormValidationError, getUploadTransportErrorMessage } from "@/lib/uploadFormValidation";
import { welcomeGreeting } from "@/lib/greeting";
import { WelcomeOverlay } from "@/components/WelcomeOverlay";
import { PwaShortcutGuide } from "@/components/PwaShortcutGuide";
import { AeieSubjectPicker } from "@/components/AeieSubjectPicker";
import { AlertCircle, Bookmark, CheckCircle2, Download, ExternalLink, FileClock, FileText, Flag, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const Stat = ({ icon: Icon, value, label }: { icon: typeof Bookmark; value: number | string; label: string }) => <div className="rounded-2xl border border-slate-200 bg-white p-5"><Icon className="text-[#0b4eb3]" size={19} /><p className="mt-4 font-display text-3xl font-semibold text-[#062b6f]">{value}</p><p className="mt-1 text-xs font-bold uppercase tracking-[.12em] text-slate-400">{label}</p></div>;

export function SubmissionExperience() { return <DashboardContent submissionOnly />; }

export default function Dashboard() { return <DashboardContent />; }

function DashboardContent({ submissionOnly = false }: { submissionOnly?: boolean }) {
  usePageMeta({ title: "Dashboard | UIT Resource Hub", description: "Protected UIT Resource Hub student dashboard.", noIndex: true });
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const student = trpc.student.dashboard.useQuery(undefined, { enabled: Boolean(user) });
  const taxonomy = trpc.student.taxonomy.useQuery(undefined, { enabled: Boolean(user) });
  const isSuperAdmin = !submissionOnly && user?.institutionRole === "super_admin";
  const pendingReview = trpc.management.pendingResources.useQuery(undefined, { enabled: isSuperAdmin });
  const approvedReview = trpc.management.approvedResources.useQuery(undefined, { enabled: isSuperAdmin });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [branchId, setBranchId] = useState("");
  const [yearId, setYearId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [typeId, setTypeId] = useState("");
  const [academicYear, setAcademicYear] = useState("2025-26");
  const [file, setFile] = useState<File | null>(null);
  const [externalLink, setExternalLink] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);
  const [removalTarget, setRemovalTarget] = useState<{ id: number; title: string } | null>(null);
  const createUploadSlot = trpc.student.createUploadSlot.useMutation();
  const submitResource = trpc.student.submitResource.useMutation({
    onSuccess: () => {
      void student.refetch();
      setTitle(""); setDescription(""); setSubjectName(""); setFile(null); setExternalLink("");
      setFormError(null); setFormSuccess("Resource submitted successfully and is now awaiting Super Admin approval.");
      toast.success("Resource submitted for Super Admin approval.");
    },
    onError: error => {
      const message = getUploadTransportErrorMessage(error);
      setFormSuccess(null); setFormError(message); toast.error(message);
    },
  });
  const previewOwnedUpload = trpc.student.previewUpload.useMutation();
  const previewPendingResource = trpc.management.previewPendingResource.useMutation();
  const approveResource = trpc.management.reviewResource.useMutation({
    onSuccess: async () => {
      await Promise.all([
        student.refetch(),
        pendingReview.refetch(),
        utils.public.resources.invalidate(),
        utils.public.taxonomy.invalidate(),
        utils.public.home.invalidate(),
      ]);
      setReviewMessage("Resource approved and published to the public catalogue.");
      toast.success("Resource approved and published.");
    },
    onError: error => {
      const message = error.message || "The resource could not be approved.";
      setReviewMessage(message);
      toast.error(message);
    },
  });
  const removeManagedResource = trpc.management.removeResource.useMutation({
    onSuccess: async () => {
      await Promise.all([
        student.refetch(),
        pendingReview.refetch(),
        approvedReview.refetch(),
        utils.public.resources.invalidate(),
        utils.public.taxonomy.invalidate(),
        utils.public.home.invalidate(),
      ]);
      setReviewMessage("Resource removed from the platform and public discovery.");
      toast.success("Resource removed.");
    },
    onError: error => {
      const message = error.message || "The resource could not be removed.";
      setReviewMessage(message);
      toast.error(message);
    },
  });

  useEffect(() => {
    if (user?.branchId) setBranchId(String(user.branchId));
    if (user?.studyYearId) setYearId(String(user.studyYearId));
  }, [user]);

  const selectedBranchCode = (taxonomy.data?.branches as Array<{ id: number; code: string }> | undefined)?.find(item => String(item.id) === branchId)?.code;
  const isAeieBranch = selectedBranchCode === "AEIE";

  const handleFileChange = (selectedFile: File | null) => {
    setFormError(null); setFormSuccess(null);
    if (!selectedFile) return setFile(null);
    if (selectedFile.size > 5 * 1024 * 1024) {
      const message = "File too large! Max allowed size is 5 MB.";
      setFile(null); setFormError(message); toast.error(message); return;
    }
    if (!/\.(pdf|zip)$/i.test(selectedFile.name)) {
      const message = "Direct uploads must be PDF or ZIP files.";
      setFile(null); setFormError(message); toast.error(message); return;
    }
    setExternalLink(""); setFile(selectedFile);
  };

  const upload = async () => {
    setFormError(null); setFormSuccess(null);
    const validationError = getUploadFormValidationError({ title, academicYear, branchId, yearId, semesterId, subjectName, typeId, hasFile: Boolean(file), hasExternalLink: Boolean(externalLink.trim()) });
    if (validationError) { setFormError(validationError); toast.error(validationError); return; }
    try {
      let uploadedFile: { fileName: string; mimeType: string; size: number; storageKey: string } | undefined;
      if (file) {
        const metadata = { fileName: file.name, mimeType: file.type || "application/octet-stream", size: file.size };
        const slot = await createUploadSlot.mutateAsync(metadata);
        const transfer = await fetch(slot.signedUrl, { method: "PUT", headers: { "Content-Type": metadata.mimeType, "x-upsert": "false" }, body: file });
        if (!transfer.ok) throw new Error("The document could not be transferred to secure storage. Please try again.");
        uploadedFile = { ...metadata, storageKey: slot.storageKey };
      }
      submitResource.mutate({
        title: title.trim(), description: description.trim() || undefined,
        branchId: Number(branchId), studyYearId: Number(yearId), semesterId: Number(semesterId),
        subjectName: subjectName.trim(), resourceTypeId: Number(typeId), academicYear,
        file: uploadedFile,
        externalLink: externalLink.trim() || undefined,
      });
    } catch (error) {
      const message = getUploadTransportErrorMessage(error, "Unable to prepare this resource for upload.");
      setFormError(message); toast.error(message);
    }
  };

  const openPreview = async (resourceId: number, source: "owned" | "review") => {
    try {
      const preview = source === "owned"
        ? await previewOwnedUpload.mutateAsync({ resourceId })
        : await previewPendingResource.mutateAsync({ resourceId });
      window.open(preview.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      const message = getUploadTransportErrorMessage(error, "The uploaded resource could not be opened for review.");
      setReviewMessage(message);
      toast.error(message);
    }
  };
  const requestRemoval = (resourceId: number, title: string) => {
    setRemovalTarget({ id: resourceId, title });
  };

  return <DashboardLayout hideAdminNavigation={submissionOnly}><WelcomeOverlay storageKey="uit-dashboard-welcome-v2" enabled={Boolean(user)} name={user?.name} eyebrow="Your UIT workspace" title="Welcome back, {name}!" description="Your saved material, contributions, and academic tools are ready for the next step." /><div className="mx-auto max-w-6xl pb-10">
    <section className="welcome-banner rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-blue-50 px-5 py-5 shadow-sm dark:border-indigo-900/60 dark:from-indigo-950/45 dark:via-gray-800 dark:to-blue-950/35 sm:px-6"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Your UIT workspace</p><h1 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white sm:text-3xl">{welcomeGreeting(user?.name)}</h1><p className="mt-2 text-sm text-slate-600 dark:text-gray-300">{submissionOnly ? "Ready to share material for a thoughtful review?" : isSuperAdmin ? "Your platform management tools are ready." : "Your saved materials and contribution tools are ready."}</p></section>
    <div className="mt-7 flex flex-col justify-between gap-4 border-b border-slate-200 pb-7 dark:border-gray-700 sm:flex-row sm:items-end"><div><p className="blueprint-kicker">{submissionOnly ? "Contribution workspace" : isSuperAdmin ? "Platform management" : "Student workspace"}</p><h2 className="mt-2 font-display text-3xl font-semibold text-[#062b6f]">{submissionOnly ? "Share notes with the UIT community." : isSuperAdmin ? "Manage the UIT Resource Hub." : "Keep your academic work moving."}</h2><p className="mt-2 text-sm text-slate-500">{submissionOnly ? "Submit course material for Super Admin review. Only approved resources become public." : isSuperAdmin ? "Review resources, manage platform settings, and publish announcements from one protected workspace." : "Upload course material for review, then follow its approval status here."}</p></div><Link href="/resources"><Button className="bg-[#0b4eb3] hover:bg-[#062b6f]">Explore resources</Button></Link></div>
    {!submissionOnly ? <><section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat icon={Bookmark} value={student.data?.bookmarks ?? "—"} label="Bookmarks" /><Stat icon={Upload} value={student.data?.uploads ?? "—"} label="My uploads" /><Stat icon={Download} value={student.data?.downloads ?? "—"} label="Downloads" /><Stat icon={Flag} value={student.data?.openReports ?? "—"} label="Open reports" /></section><PwaShortcutGuide /></> : null}
    <section className="mt-8 rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_18px_45px_-35px_rgba(15,55,130,.35)]"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="blueprint-kicker">Secure submission</p><h2 className="mt-2 font-display text-2xl font-semibold text-[#062b6f]">Upload a resource</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Files are validated, stored securely, and remain private until the Super Admin approves them.</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700"><FileClock size={14} /> Pending approval</span></div>
      {formError ? <div role="alert" aria-live="assertive" className="mt-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 shrink-0" size={18} /><div><p className="font-semibold">Upload could not be submitted</p><p className="mt-1 leading-5">{formError}</p></div></div> : null}
      {formSuccess ? <div role="status" aria-live="polite" className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 shrink-0" size={18} /><div><p className="font-semibold">Submission received</p><p className="mt-1 leading-5">{formSuccess}</p></div></div> : null}
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">Title<input value={title} onChange={event => setTitle(event.target.value)} placeholder="Data Structures unit notes" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Academic year<input value={academicYear} onChange={event => setAcademicYear(event.target.value)} placeholder="2025-26" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Document <span className="font-normal text-slate-400">PDF or ZIP, max 5 MB</span><input type="file" accept=".pdf,.zip,application/pdf,application/zip" onChange={event => handleFileChange(event.target.files?.[0] || null)} className="mt-2 block w-full text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" /></label>
        <label className="text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-2">External Resource Link (Google Drive / OneDrive) <span className="font-normal text-slate-400">optional</span><input type="url" value={externalLink} onChange={event => { setExternalLink(event.target.value); if (event.target.value.trim()) setFile(null); }} placeholder="https://drive.google.com/..." className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Branch<select value={branchId} onChange={event => setBranchId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select branch</option>{(taxonomy.data?.branches as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Study year<select value={yearId} onChange={event => setYearId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select study year</option>{(taxonomy.data?.studyYears as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Semester<select value={semesterId} onChange={event => setSemesterId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select semester</option>{(taxonomy.data?.semesters as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <AeieSubjectPicker value={subjectName} isAeieBranch={isAeieBranch} onValueChange={value => { setSubjectName(value); setFormError(null); }} />
        <label className="text-sm font-medium text-slate-700">Resource type<select value={typeId} onChange={event => setTypeId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select type</option>{(taxonomy.data?.resourceTypes as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-2">Description <span className="font-normal text-slate-400">optional</span><Textarea value={description} onChange={event => setDescription(event.target.value)} placeholder="Describe the resource for students and reviewers." className="mt-2 min-h-24" /></label>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="max-w-2xl text-xs leading-5 text-slate-500">AEIE uploads can use the searchable Sem 3–8 subject list or Other / Add Custom Subject. Submissions still save the chosen subject as raw text. Direct uploads are limited to PDF or ZIP files up to 5 MB; use a Google Drive / OneDrive link for larger resources.</p><Button disabled={submitResource.isPending || createUploadSlot.isPending} onClick={upload} className="bg-[#0b4eb3] hover:bg-[#062b6f]"><Upload className="mr-2" size={16} />{createUploadSlot.isPending ? "Preparing upload…" : submitResource.isPending ? "Submitting…" : "Submit resource"}</Button></div>
    </section>
    <section id="my-uploads" className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_.85fr]"><div className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-display text-xl font-semibold text-[#062b6f]">Recent uploads</h2><p className="mt-1 text-sm text-slate-500">Open a submitted document or external link to verify it before review.</p><div className="mt-5 space-y-3">{student.data?.recentUploads.length ? student.data.recentUploads.map(item => <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3"><button type="button" onClick={() => void openPreview(item.id, "owned")} disabled={previewOwnedUpload.isPending} className="min-w-0 text-left transition hover:text-blue-700 disabled:cursor-wait"><p className="truncate text-sm font-semibold text-slate-800 hover:underline">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.status} · {item.isExternal ? "external link" : item.fileName}</p><p className="mt-1 text-xs font-medium text-slate-500">{formatUploadTimestamp(item.createdAt)}</p></button><button type="button" aria-label={`Open ${item.title}`} onClick={() => void openPreview(item.id, "owned")} disabled={previewOwnedUpload.isPending} className="rounded-lg p-2 text-blue-600 transition hover:bg-blue-50 disabled:cursor-wait"><ExternalLink size={18} /></button></div>) : <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">Your submitted resources will appear here after upload.</p>}</div></div><div className="rounded-2xl bg-[#062b6f] p-6 text-white"><ShieldCheck className="text-cyan-200" size={24} /><p className="mt-5 text-xs font-bold uppercase tracking-[.14em] text-cyan-200">Account access</p><h2 className="mt-2 font-display text-xl font-semibold">{user?.institutionRole?.replace("_", " ") || "student"}</h2><p className="mt-3 text-sm leading-6 text-blue-100">Only approved documents become visible in the public resource catalogue.</p></div></section>
    {isSuperAdmin ? <><GlobalSettings /><TeamManagement /><AnnouncementManagement /><section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/50 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="blueprint-kicker">Super-admin review</p><h2 className="mt-2 font-display text-xl font-semibold text-[#062b6f]">Pending resources</h2><p className="mt-1 text-sm text-slate-600">Open files or external links, then approve reviewed resources for public discovery or remove an invalid submission.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{pendingReview.data?.length ?? 0} pending</span></div>{reviewMessage ? <p role="status" className="mt-4 rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-medium text-blue-800">{reviewMessage}</p> : null}<div className="mt-5 space-y-3">{pendingReview.isLoading ? <p className="text-sm text-slate-500">Loading pending resources…</p> : pendingReview.data?.length ? pendingReview.data.map(item => <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subjectName} · {item.branchCode} · {item.isExternal ? "external link" : item.fileName} · submitted by {item.uploadedByName || item.uploadedByEmail || "student"}</p><p className="mt-1 text-xs font-medium text-slate-500">{formatUploadTimestamp(item.createdAt)}</p></div><div className="flex shrink-0 flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => void openPreview(item.id, "review")} disabled={previewPendingResource.isPending} className="border-blue-200 text-blue-700 hover:bg-blue-50"><ExternalLink className="mr-2" size={15} />Open</Button><Button type="button" onClick={() => approveResource.mutate({ resourceId: item.id, status: "approved" })} disabled={approveResource.isPending || removeManagedResource.isPending} className="bg-emerald-600 hover:bg-emerald-700"><CheckCircle2 className="mr-2" size={15} />{approveResource.isPending ? "Approving…" : "Approve"}</Button><Button type="button" variant="outline" onClick={() => requestRemoval(item.id, item.title)} disabled={removeManagedResource.isPending || approveResource.isPending} className="border-rose-200 text-rose-700 hover:bg-rose-50"><Trash2 className="mr-2" size={15} />{removeManagedResource.isPending ? "Removing…" : "Remove"}</Button></div></div>) : <p className="rounded-xl border border-dashed border-amber-300 px-4 py-7 text-center text-sm text-slate-600">There are no pending resources to review.</p>}</div></section><section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="blueprint-kicker">Published catalogue management</p><h2 className="mt-2 font-display text-xl font-semibold text-[#062b6f]">Approved resources</h2><p className="mt-1 text-sm text-slate-600">Remove published material that was approved in error. It disappears from public search, filters, home discovery, and downloads.</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{approvedReview.data?.length ?? 0} published</span></div><div className="mt-5 space-y-3">{approvedReview.isLoading ? <p className="text-sm text-slate-500">Loading approved resources…</p> : approvedReview.data?.length ? approvedReview.data.map(item => <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subjectName} · {item.branchCode} · {item.resourceTypeName} · {item.isExternal ? "external link" : item.fileName}</p><p className="mt-1 text-xs font-medium text-slate-500">{formatUploadTimestamp(item.createdAt)}</p></div><div className="flex shrink-0 gap-2"><Link href={`/resource/${item.slug}`}><Button type="button" variant="outline" className="border-blue-200 text-blue-700 hover:bg-blue-50"><ExternalLink className="mr-2" size={15} />View</Button></Link><Button type="button" variant="outline" onClick={() => requestRemoval(item.id, item.title)} disabled={removeManagedResource.isPending} className="border-rose-200 text-rose-700 hover:bg-rose-50"><Trash2 className="mr-2" size={15} />{removeManagedResource.isPending ? "Removing…" : "Remove"}</Button></div></div>) : <p className="rounded-xl border border-dashed border-slate-300 px-4 py-7 text-center text-sm text-slate-600">There are no approved resources to manage.</p>}</div></section><AlertDialog open={Boolean(removalTarget)} onOpenChange={open => { if (!open) setRemovalTarget(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this resource?</AlertDialogTitle><AlertDialogDescription>“{removalTarget?.title}” will be removed from the platform, including public discovery and future private access. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={removeManagedResource.isPending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={removeManagedResource.isPending} onClick={() => { if (removalTarget) { removeManagedResource.mutate({ resourceId: removalTarget.id }); setRemovalTarget(null); } }} className="bg-rose-600 hover:bg-rose-700">{removeManagedResource.isPending ? "Removing…" : "Remove resource"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></> : null}
  </div></DashboardLayout>;
}
