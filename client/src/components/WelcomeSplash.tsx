import { Sparkles } from "lucide-react";
import { WelcomeOverlay } from "./WelcomeOverlay";
import { useLocation } from "wouter";

/** Public first-visit greeting. Its session-only visibility state does not affect routing or auth. */
export function WelcomeSplash() {
  const [location] = useLocation();
  return <WelcomeOverlay storageKey="uit-public-welcome-v2" enabled={location === "/"} eyebrow="University Institute of Technology" title="Welcome to UIT Resource Hub" description="Find trusted learning material, contribute course notes, and build your next project in one focused academic workspace." icon={<Sparkles size={21} />} />;
}
