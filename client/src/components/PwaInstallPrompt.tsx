import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";

type InstallOutcome = "accepted" | "dismissed";
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: InstallOutcome; platform: string }>;
};

type PwaInstallContextValue = {
  canInstall: boolean;
  isInstalled: boolean;
  promptInstall: () => Promise<InstallOutcome | "unavailable">;
};

const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);

export function usePwaInstall() {
  const context = useContext(PwaInstallContext);
  if (!context) throw new Error("usePwaInstall must be used inside PwaInstallPrompt.");
  return context;
}

export function PwaInstallPrompt({ children }: { children?: ReactNode }) {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(error => {
        console.error("[PWA] Service worker registration failed.", error);
      });
    }

    let beforeInstallPromptReceived = false;
    const missedPromptTimer = window.setTimeout(() => {
      if (!beforeInstallPromptReceived && !window.matchMedia("(display-mode: standalone)").matches) {
        console.info("[PWA] beforeinstallprompt was not exposed; use the browser menu to install this app.");
      }
    }, 2500);

    const standalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      beforeInstallPromptReceived = true;
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallEvent(null);
      setIsInstalled(true);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
       window.removeEventListener("appinstalled", handleInstalled);
       window.clearTimeout(missedPromptTimer);
     };
  }, []);

  const value = useMemo<PwaInstallContextValue>(() => ({
    canInstall: Boolean(installEvent) && !isInstalled,
    isInstalled,
    promptInstall: async () => {
      if (!installEvent || isInstalled) return "unavailable";
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      setInstallEvent(null);
      return choice.outcome;
    },
  }), [installEvent, isInstalled]);

  return <PwaInstallContext.Provider value={value}>{children}</PwaInstallContext.Provider>;
}
