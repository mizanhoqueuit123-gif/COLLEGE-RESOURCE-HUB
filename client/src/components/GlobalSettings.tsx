import { trpc } from "@/lib/trpc";
import { Switch } from "@/components/ui/switch";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export default function GlobalSettings() {
  const utils = trpc.useUtils();
  const policy = trpc.management.downloadAccessPolicy.useQuery();
  const updatePolicy = trpc.management.updateDownloadAccessPolicy.useMutation({
    onSuccess: async result => {
      await Promise.all([
        policy.refetch(),
        utils.public.downloadAccessPolicy.invalidate(),
      ]);
      toast.success(result.requireLogin ? "Login is now required for downloads." : "Guest downloads are now enabled.");
    },
    onError: error => toast.error(error.message || "The download setting could not be updated."),
  });
  const requireLogin = policy.data?.requireLogin ?? true;
  return <section className="mt-6 rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_18px_45px_-35px_rgba(15,55,130,.35)]"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0b4eb3]"><ShieldCheck size={20} /></span><div><p className="blueprint-kicker">Global settings</p><h2 className="mt-1 font-display text-xl font-semibold text-[#062b6f]">Require Login for Downloads</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">When enabled, only authenticated users can open a signed PDF or ZIP link. Turn it off to allow visitors to receive a secure, short-lived direct download link.</p></div></div><div className="flex shrink-0 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><span className="text-sm font-semibold text-slate-700">{requireLogin ? "On" : "Off"}</span><Switch checked={requireLogin} disabled={policy.isLoading || updatePolicy.isPending} onCheckedChange={checked => updatePolicy.mutate({ requireLogin: checked })} aria-label="Require Login for Downloads" /></div></div></section>;
}
