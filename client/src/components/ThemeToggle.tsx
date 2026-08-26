import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

export function ThemeToggle({ darkSurface = false }: { darkSurface?: boolean }) {
  const { theme, toggleTheme, switchable } = useTheme();
  if (!switchable || !toggleTheme) return null;
  const nextLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return <button type="button" onClick={toggleTheme} aria-label={nextLabel} title={nextLabel} className={`theme-toggle grid h-9 w-9 place-items-center rounded-xl border ${darkSurface ? "border-white/15 bg-white/10 text-cyan-100 hover:bg-white/18" : "border-indigo-100 bg-white/70 text-indigo-700 hover:bg-indigo-50"}`}><Sun className={`absolute size-4 transition duration-300 ${theme === "dark" ? "scale-0 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`} /><Moon className={`absolute size-4 transition duration-300 ${theme === "dark" ? "scale-100 rotate-0 opacity-100" : "scale-0 -rotate-90 opacity-0"}`} /></button>;
}
