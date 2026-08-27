import { Button } from "@/components/ui/button";
import { greetingName } from "@/lib/greeting";
import { CheckCircle2, Sparkles, X } from "lucide-react";
import { ReactNode, useEffect, useState } from "react";

type WelcomeOverlayProps = { storageKey: string; title: string; description: string; name?: string | null; eyebrow: string; icon?: ReactNode; enabled?: boolean };

/**
 * A client-only, once-per-session modal. It does not query, mutate, or redirect;
 * existing authentication and route state remain wholly outside of this component.
 */
export function WelcomeOverlay({ storageKey, title, description, name, eyebrow, icon, enabled = true }: WelcomeOverlayProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    try { if (sessionStorage.getItem(storageKey) !== "shown") setOpen(true); } catch { setOpen(true); }
  }, [enabled, storageKey]);
  const dismiss = () => { try { sessionStorage.setItem(storageKey, "shown"); } catch {} setOpen(false); };
  if (!open || !enabled) return null;
  return <div role="dialog" aria-modal="true" aria-labelledby={`${storageKey}-title`} className="welcome-overlay fixed inset-0 z-[90] grid place-items-center bg-slate-950/55 p-4 backdrop-blur-[2px]"><section className="welcome-overlay__card relative w-full max-w-md overflow-hidden rounded-3xl border border-white/20 bg-white p-6 shadow-2xl dark:border-indigo-500/35 dark:bg-gray-800 sm:p-7"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-indigo-500 to-blue-600" /><button type="button" aria-label="Dismiss welcome message" onClick={dismiss} className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-gray-700 dark:hover:text-white"><X size={17} /></button><span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-200">{icon || <Sparkles size={21} />}</span><p className="mt-5 text-[10px] font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">{eyebrow}</p><h2 id={`${storageKey}-title`} className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title.replace("{name}", greetingName(name))}</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">{description}</p><div className="mt-6 flex items-center justify-between gap-3"><span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={15} />Ready when you are</span><Button type="button" onClick={dismiss} className="bg-indigo-600 px-4 hover:bg-indigo-700">Let’s begin</Button></div></section></div>;
}
