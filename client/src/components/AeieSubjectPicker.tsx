import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { aeieSubjectOptions } from "@/lib/aeieCurriculum";
import { Check, ChevronsUpDown, PlusCircle, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type AeieSubjectPickerProps = {
  value: string;
  onValueChange: (value: string) => void;
  isAeieBranch: boolean;
};

/** Static picker only: it sends the same raw subject text as the former input and performs no query, mutation, or storage access. */
export function AeieSubjectPicker({ value, onValueChange, isAeieBranch }: AeieSubjectPickerProps) {
  const [open, setOpen] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const selectedOption = useMemo(() => aeieSubjectOptions.find(option => option.title === value), [value]);

  useEffect(() => {
    if (!value || selectedOption) setCustomMode(false);
  }, [selectedOption, value]);

  if (!isAeieBranch) {
    return <label className="text-sm font-medium text-slate-700 dark:text-gray-200">Subject<Input value={value} onChange={event => onValueChange(event.target.value)} minLength={2} maxLength={200} placeholder="Type the subject name" className="mt-2 border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-900" /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Type any subject name. Select AEIE as the branch to use its preloaded subject list.</span></label>;
  }

  if (customMode) {
    return <label className="text-sm font-medium text-slate-700 dark:text-gray-200">Subject <span className="font-normal text-slate-400">custom AEIE subject</span><Input autoFocus value={value} onChange={event => onValueChange(event.target.value)} minLength={2} maxLength={200} placeholder="Enter a custom subject name" className="mt-2 border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-900" /><span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal text-slate-500 dark:text-gray-400">Saved exactly as typed. <button type="button" onClick={() => { setCustomMode(false); onValueChange(""); }} className="font-semibold text-indigo-700 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200">Choose from AEIE list instead</button></span></label>;
  }

  return <div><p id="aeie-subject-picker-label" className="text-sm font-medium text-slate-700 dark:text-gray-200">Subject <span className="font-normal text-indigo-600 dark:text-indigo-300">AEIE Sem 3–8</span></p><Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-labelledby="aeie-subject-picker-label" className="mt-2 h-11 w-full justify-between border-slate-200 bg-white px-3 font-normal text-slate-700 hover:bg-slate-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800"><span className="truncate">{selectedOption?.label || "Search and select an AEIE subject"}</span><ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></PopoverTrigger><PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start"><Command><CommandInput placeholder="Search AEIE subjects…" /><CommandList><CommandEmpty>No preloaded subject found. Choose a custom subject below.</CommandEmpty><CommandGroup heading="AEIE subject list · Semesters 3–8">{aeieSubjectOptions.map(option => <CommandItem key={option.title} value={option.label} onSelect={() => { onValueChange(option.title); setOpen(false); }}><Check className={`mr-2 h-4 w-4 ${value === option.title ? "opacity-100" : "opacity-0"}`} /><div className="min-w-0"><p className="truncate">{option.title}</p><p className="mt-0.5 text-[11px] text-slate-500">{option.semester}</p></div></CommandItem>)}</CommandGroup><CommandGroup heading="Can’t find a subject?"><CommandItem value="other add custom subject" onSelect={() => { setCustomMode(true); onValueChange(""); setOpen(false); }}><PlusCircle className="mr-2 h-4 w-4 text-indigo-600" /><span>Other / Add Custom Subject</span></CommandItem></CommandGroup></CommandList></Command></PopoverContent></Popover><p className="mt-1.5 flex items-center gap-1.5 text-xs leading-5 text-slate-500 dark:text-gray-400"><Search size={13} />Search the preloaded AEIE subjects or choose Other to save a new subject name.</p></div>;
}
