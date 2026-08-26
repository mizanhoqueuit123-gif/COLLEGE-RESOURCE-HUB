import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { trpc } from "@/lib/trpc";
import { BookOpen, FileText, Home, Search, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";

export function GlobalCommandPalette() {
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => { const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 300); return () => window.clearTimeout(timeout); }, [query]);
  useEffect(() => { const onKeyDown = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setOpen(value => !value); } }; window.addEventListener("keydown", onKeyDown); return () => window.removeEventListener("keydown", onKeyDown); }, []);
  const resources = trpc.public.resources.useQuery({ query: debouncedQuery || undefined, page: 1, pageSize: 8, order: "recent" }, { enabled: open });
  const navigate = (path: string) => { setOpen(false); setQuery(""); setLocation(path); };
  return <CommandDialog open={open} onOpenChange={setOpen} title="Search UIT Resource Hub" description="Search materials and jump to key hub actions." className="max-w-xl rounded-2xl dark:bg-gray-800"><CommandInput value={query} onValueChange={setQuery} placeholder="Search notes, subjects, or resource titles…" /><CommandList><CommandEmpty>{resources.isLoading ? "Searching materials…" : "No matching materials or commands."}</CommandEmpty><CommandGroup heading="Quick actions"><CommandItem value="home" onSelect={() => navigate("/")}><Home />Home</CommandItem><CommandItem value="catalogue browse resources" onSelect={() => navigate("/resources")}><BookOpen />Browse catalogue<CommandShortcut>⌘ K</CommandShortcut></CommandItem><CommandItem value="submit upload notes" onSelect={() => navigate("/submit")}><Upload />Submit notes</CommandItem></CommandGroup><CommandSeparator />{resources.data?.items.length ? <CommandGroup heading="Resources">{resources.data.items.map(resource => <CommandItem key={resource.id} value={`${resource.title} ${resource.subjectName} ${resource.branchCode}`} onSelect={() => navigate(`/resource/${resource.slug}`)}><FileText /><span className="min-w-0 flex-1 truncate">{resource.title}</span><span className="text-xs text-muted-foreground">{resource.branchCode}</span></CommandItem>)}</CommandGroup> : null}</CommandList></CommandDialog>;
}
