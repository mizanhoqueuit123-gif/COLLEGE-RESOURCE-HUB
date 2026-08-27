import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

/** A visual-only, non-blocking load welcome. It reads and writes no auth or route state. */
export function WelcomeSplash() {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => setVisible(false), 720); return () => window.clearTimeout(timer); }, []);
  if (!visible) return null;
  return <div aria-hidden="true" className="welcome-splash pointer-events-none fixed inset-0 z-[90] grid place-items-center bg-slate-950"><div className="welcome-splash__panel flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-white shadow-2xl backdrop-blur-xl"><span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-300/15 text-cyan-200"><Sparkles size={18} /></span><span><span className="block text-sm font-semibold">Welcome to UIT Resource Hub</span><span className="mt-0.5 block text-xs text-blue-100">Learn, build, and share with confidence.</span></span></div></div>;
}
