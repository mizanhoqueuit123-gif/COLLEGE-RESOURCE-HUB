import { Download } from "lucide-react";
import { useEffect, useState } from "react";

type DeferredInstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<DeferredInstallPrompt | null>(null);
  useEffect(() => { if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined); const handler = (event: Event) => { event.preventDefault(); setDeferred(event as DeferredInstallPrompt); }; window.addEventListener("beforeinstallprompt", handler); return () => window.removeEventListener("beforeinstallprompt", handler); }, []);
  const install = async () => { if (!deferred) return; await deferred.prompt(); const choice = await deferred.userChoice; if (choice.outcome === "accepted") setDeferred(null); };
  if (!deferred) return null;
  return <button type="button" onClick={install} className="fixed bottom-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white/95 px-3.5 py-2.5 text-sm font-semibold text-indigo-700 shadow-lg backdrop-blur transition hover:-translate-y-0.5 hover:shadow-xl dark:border-indigo-500/40 dark:bg-gray-800/95 dark:text-indigo-200" aria-label="Install UIT Resource Hub"><Download size={16} />Install app</button>;
}
