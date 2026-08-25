import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { trpc } from "@/lib/trpc";
import { Bookmark, Download, FileClock, FileText, Flag, ShieldCheck, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const Stat = ({ icon: Icon, value, label }: { icon: typeof Bookmark; value: number | string; label: string }) => <div className="rounded-2xl border border-slate-200 bg-white p-5"><Icon className="text-[#0b4eb3]" size={19} /><p className="mt-4 font-display text-3xl font-semibold text-[#062b6f]">{value}</p><p className="mt-1 text-xs font-bold uppercase tracking-[.12em] text-slate-400">{label}</p></div>;

export default function Dashboard() {
  usePageMeta({ title: "Dashboard | UIT Resource Hub", description: "Protected UIT Resource Hub student dashboard.", noIndex: true });
  const { user } = useAuth();
  const student = trpc.student.dashboard.useQuery(undefined, { enabled: Boolean(user) });
  const taxonomy = trpc.student.taxonomy.useQuery(undefined, { enabled: Boolean(user) });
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
  const submitResource = trpc.student.submitResource.useMutation({
    onSuccess: async () => {
      await student.refetch();
      setTitle(""); setDescription(""); setSubjectName(""); setFile(null); setExternalLink("");
      toast.success("Resource submitted for moderator approval.");
    },
    onError: error => toast.error(error.message),
  });

  useEffect(() => {
    if (user?.branchId) setBranchId(String(user.branchId));
    if (user?.studyYearId) setYearId(String(user.studyYearId));
  }, [user]);

  const handleFileChange = (selectedFile: File | null) => {
    if (!selectedFile) return setFile(null);
    if (selectedFile.size > 2 * 1024 * 1024) {
      setFile(null); toast.error("File too large! Max allowed size is 2 MB."); return;
    }
    if (!/\.(pdf|zip)$/i.test(selectedFile.name)) {
      setFile(null); toast.error("Direct uploads must be PDF or ZIP files."); return;
    }
    setExternalLink(""); setFile(selectedFile);
  };

  const upload = async () => {
    if (!file && !externalLink.trim()) return toast.error("Upload a PDF/ZIP file or provide an external resource link.");
    const base64 = file ? await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Unable to read this file."));
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.readAsDataURL(file);
    }) : undefined;
    submitResource.mutate({
      title: title.trim(), description: description.trim() || undefined,
      branchId: Number(branchId), studyYearId: Number(yearId), semesterId: Number(semesterId),
      subjectName: subjectName.trim(), resourceTypeId: Number(typeId), academicYear,
      file: file && base64 ? { fileName: file.name, mimeType: file.type || "application/octet-stream", size: file.size, base64 } : undefined,
      externalLink: externalLink.trim() || undefined,
    });
  };

  const ready = title.trim().length >= 4 && subjectName.trim().length >= 2 && (!!file || !!externalLink.trim()) && !!branchId && !!yearId && !!semesterId && !!typeId && /^\d{4}(?:-\d{2,4})?$/.test(academicYear);
  return <DashboardLayout><div className="mx-auto max-w-6xl pb-10">
    <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-7 sm:flex-row sm:items-end"><div><p className="blueprint-kicker">Student workspace</p><h1 className="mt-2 font-display text-3xl font-semibold text-[#062b6f]">Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}.</h1><p className="mt-2 text-sm text-slate-500">Upload course material for review, then follow its approval status here.</p></div><Link href="/resources"><Button className="bg-[#0b4eb3] hover:bg-[#062b6f]">Explore resources</Button></Link></div>
    <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat icon={Bookmark} value={student.data?.bookmarks ?? "—"} label="Bookmarks" /><Stat icon={Upload} value={student.data?.uploads ?? "—"} label="My uploads" /><Stat icon={Download} value={student.data?.downloads ?? "—"} label="Downloads" /><Stat icon={Flag} value={student.data?.openReports ?? "—"} label="Open reports" /></section>
    <section className="mt-8 rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_18px_45px_-35px_rgba(15,55,130,.35)]"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="blueprint-kicker">Secure submission</p><h2 className="mt-2 font-display text-2xl font-semibold text-[#062b6f]">Upload a resource</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Files are validated, stored securely, and remain private until a moderator approves them.</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700"><FileClock size={14} /> Pending approval</span></div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">Title<input value={title} onChange={event => setTitle(event.target.value)} placeholder="Data Structures unit notes" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Academic year<input value={academicYear} onChange={event => setAcademicYear(event.target.value)} placeholder="2025-26" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Document <span className="font-normal text-slate-400">PDF or ZIP, max 2 MB</span><input type="file" accept=".pdf,.zip,application/pdf,application/zip" onChange={event => handleFileChange(event.target.files?.[0] || null)} className="mt-2 block w-full text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700" /></label>
        <label className="text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-2">External Resource Link (Google Drive / OneDrive) <span className="font-normal text-slate-400">optional</span><input type="url" value={externalLink} onChange={event => { setExternalLink(event.target.value); if (event.target.value.trim()) setFile(null); }} placeholder="https://drive.google.com/..." className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Branch<select value={branchId} onChange={event => setBranchId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select branch</option>{(taxonomy.data?.branches as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Study year<select value={yearId} onChange={event => setYearId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select study year</option>{(taxonomy.data?.studyYears as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Semester<select value={semesterId} onChange={event => setSemesterId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select semester</option>{(taxonomy.data?.semesters as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Subject<input value={subjectName} onChange={event => setSubjectName(event.target.value)} minLength={2} maxLength={200} placeholder="Type the subject name" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Resource type<select value={typeId} onChange={event => setTypeId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select type</option>{(taxonomy.data?.resourceTypes as any[] | undefined)?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-2">Description <span className="font-normal text-slate-400">optional</span><Textarea value={description} onChange={event => setDescription(event.target.value)} placeholder="Describe the resource for students and reviewers." className="mt-2 min-h-24" /></label>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="max-w-2xl text-xs leading-5 text-slate-500">Type the subject name directly. Direct uploads are limited to PDF or ZIP files up to 2 MB; compress PDFs or use a Google Drive / OneDrive link for larger resources.</p><Button disabled={!ready || submitResource.isPending} onClick={upload} className="bg-[#0b4eb3] hover:bg-[#062b6f]"><Upload className="mr-2" size={16} />{submitResource.isPending ? "Submitting…" : "Submit resource"}</Button></div>
    </section>
    <section className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_.85fr]"><div className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-display text-xl font-semibold text-[#062b6f]">Recent uploads</h2><div className="mt-5 space-y-3">{student.data?.recentUploads.length ? student.data.recentUploads.map(item => <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3"><div><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.status} · {new Date(item.createdAt).toLocaleDateString()}</p></div><FileText className="text-blue-500" size={18} /></div>) : <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">Your submitted resources will appear here after upload.</p>}</div></div><div className="rounded-2xl bg-[#062b6f] p-6 text-white"><ShieldCheck className="text-cyan-200" size={24} /><p className="mt-5 text-xs font-bold uppercase tracking-[.14em] text-cyan-200">Account access</p><h2 className="mt-2 font-display text-xl font-semibold">{user?.institutionRole?.replace("_", " ") || "student"}</h2><p className="mt-3 text-sm leading-6 text-blue-100">Only approved documents become visible in the public resource catalogue.</p></div></section>
  </div></DashboardLayout>;
}
