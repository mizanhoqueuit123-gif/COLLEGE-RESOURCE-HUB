import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { KeyRound, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type TeamRole = "local_admin" | "contributor";
const roleLabel = (role: TeamRole) => role === "local_admin" ? "Local Admin" : "Contributor";
const localTime = (value: Date | string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function TeamManagement() {
  const utils = trpc.useUtils();
  const members = trpc.management.teamMembers.useQuery();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<TeamRole>("local_admin");
  const refresh = async () => { await Promise.all([members.refetch(), utils.management.teamMembers.invalidate()]); };
  const createMember = trpc.management.createTeamMember.useMutation({
    onSuccess: async () => { await refresh(); setName(""); setEmail(""); setPassword(""); setRole("local_admin"); toast.success("Team account created. Share the credentials privately with this member."); },
    onError: error => toast.error(error.message || "The team account could not be created."),
  });
  const updateRole = trpc.management.updateTeamMemberRole.useMutation({
    onSuccess: async () => { await refresh(); toast.success("Team role updated."); },
    onError: error => toast.error(error.message || "The team role could not be updated."),
  });
  const addMember = () => {
    if (name.trim().length < 2) { toast.error("Enter the member’s name."); return; }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { toast.error("Enter a valid email address."); return; }
    if (password.length < 14) { toast.error("Use a password with at least 14 characters."); return; }
    createMember.mutate({ name: name.trim(), email: email.trim(), password, role });
  };

  return <section className="mt-6 rounded-2xl border border-cyan-200 bg-cyan-50/40 p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="blueprint-kicker">Super-admin access control</p><h2 className="mt-2 font-display text-xl font-semibold text-[#062b6f]">Team management</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Create local accounts for trusted team members. Local Admins and Contributors can sign in and submit resources; only you can approve, remove, or publish content.</p></div><span className="inline-flex items-center gap-2 rounded-full bg-cyan-100 px-3 py-1 text-xs font-bold text-cyan-800"><Users size={14} /> {members.data?.length ?? 0} team members</span></div>
    <div className="mt-5 rounded-xl border border-cyan-100 bg-white p-4"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><label className="text-sm font-semibold text-slate-700">Name<input value={name} onChange={event => setName(event.target.value)} maxLength={160} placeholder="Team member name" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label><label className="text-sm font-semibold text-slate-700">Email<input value={email} onChange={event => setEmail(event.target.value)} type="email" autoComplete="off" maxLength={320} placeholder="member@example.edu" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label><label className="text-sm font-semibold text-slate-700">Temporary password<input value={password} onChange={event => setPassword(event.target.value)} type="password" autoComplete="new-password" minLength={14} maxLength={160} placeholder="At least 14 characters" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><span className="mt-1 block text-xs font-normal text-slate-500">Stored securely; it is never shown again.</span></label><label className="text-sm font-semibold text-slate-700">Team role<select value={role} onChange={event => setRole(event.target.value as TeamRole)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="local_admin">Local Admin</option><option value="contributor">Contributor</option></select></label></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-slate-500"><KeyRound className="mt-0.5 shrink-0 text-cyan-700" size={15} />Share the account email and password with the member privately. They sign in through the existing local sign-in option.</p><Button type="button" onClick={addMember} disabled={createMember.isPending} className="bg-[#0b4eb3] hover:bg-[#062b6f]"><UserPlus className="mr-2" size={16} />{createMember.isPending ? "Creating…" : "Add team member"}</Button></div></div>
    <div className="mt-5 space-y-3">{members.isLoading ? <p className="text-sm text-slate-500">Loading team members…</p> : members.data?.length ? members.data.map(member => <article key={member.id} className="flex flex-col gap-3 rounded-xl border border-cyan-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-semibold text-slate-900">{member.name || member.email}</h3><span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-cyan-800">{roleLabel(member.institutionRole)}</span></div><p className="mt-1 truncate text-sm text-slate-600">{member.email}</p><p className="mt-1 text-xs text-slate-500">Last signed in: {localTime(member.lastSignedIn)}</p></div><label className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">Role<select aria-label={`Role for ${member.email}`} value={member.institutionRole} disabled={updateRole.isPending} onChange={event => updateRole.mutate({ userId: member.id, role: event.target.value as TeamRole })} className="mt-1 block rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium normal-case tracking-normal text-slate-700"><option value="local_admin">Local Admin</option><option value="contributor">Contributor</option></select></label></article>) : <p className="rounded-xl border border-dashed border-cyan-200 px-4 py-7 text-center text-sm text-slate-500">No Local Admin or Contributor accounts have been created yet.</p>}</div>
    <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><ShieldCheck className="mt-0.5 shrink-0" size={16} />Local Admins and Contributors can upload resources through their own dashboards. They cannot see the pending review queue, approve a resource, remove another member’s work, manage announcements, or change platform settings.</div>
  </section>;
}
