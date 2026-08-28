import { trpc } from "@/lib/trpc";
import { useTheme } from "@/contexts/ThemeContext";
import { Bot, ChevronDown, CirclePower, LayoutDashboard, Library, MessageCircle, Mic, Moon, ScanLine, Send, Sparkles, Sun, Upload, UserRound, X, Zap } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";

type ChatMessage = { role: "user" | "assistant"; content: string };
type VoiceResult = { results: ArrayLike<ArrayLike<{ transcript: string }>>; resultIndex: number };
type BrowserRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: VoiceResult) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};
type BrowserRecognitionConstructor = new () => BrowserRecognition;

const welcome: ChatMessage = {
  role: "assistant",
  content: "Hi, I’m the UIT academic assistant. Type or say a quick command, or ask about materials and filters.",
};

const quickCommands = [
  { label: "Open Scanner", prompt: "Open scanner", icon: ScanLine },
  { label: "Dashboard", prompt: "Go to dashboard", icon: LayoutDashboard },
  { label: "Browse notes", prompt: "Browse catalogue", icon: Library },
  { label: "Upload notes", prompt: "Upload notes", icon: Upload },
  { label: "Turn on dark", prompt: "Turn on dark mode", icon: Moon },
  { label: "Close panel", prompt: "Close panel", icon: X },
];

function normaliseCommand(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

export function commandKind(value: string) {
  const input = normaliseCommand(value);
  if (/\b(close|hide|minimise|minimize)\b.*\b(panel|assistant|commands?)\b/.test(input)) return "close" as const;
  if (/\b(scanner|scan component|scan a component)\b/.test(input)) return "scanner" as const;
  if (/\b(dashboard|home workspace)\b/.test(input)) return "dashboard" as const;
  if (/\b(catalogue|catalog|browse notes|resources)\b/.test(input)) return "catalogue" as const;
  if (/\b(upload|submit notes|contribute)\b/.test(input)) return "upload" as const;
  if (/\b(turn off|disable|light mode|day mode)\b/.test(input) && /\b(dark|night|light|day)\b/.test(input)) return "light" as const;
  if (/\b(turn on|enable|dark mode|night mode)\b/.test(input) && /\b(dark|night)\b/.test(input)) return "dark" as const;
  return null;
}

export function AcademicChatWidget() {
  const [location, setLocation] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const chat = trpc.assistant.chat.useMutation({
    onSuccess: result => setMessages(previous => [...previous, { role: "assistant", content: result.reply }]),
    onError: () => setMessages(previous => [...previous, { role: "assistant", content: "I’m unable to respond right now. Please try again shortly or use a quick command." }]),
  });

  const addAssistantMessage = useCallback((content: string) => {
    setMessages(previous => [...previous, { role: "assistant", content }]);
  }, []);

  const runLocalCommand = useCallback((value: string) => {
    const kind = commandKind(value);
    if (!kind) return false;
    if (kind === "close") {
      addAssistantMessage("Quick Commands panel closed. Reopen it whenever you need a shortcut.");
      setOpen(false);
      return true;
    }
    if (kind === "dark" || kind === "light") {
      const target = kind === "dark" ? "dark" : "light";
      if (theme !== target) toggleTheme?.();
      addAssistantMessage(`${target === "dark" ? "Dark" : "Light"} mode is ready.`);
      return true;
    }
    const routes = { scanner: "/component-scanner", dashboard: "/dashboard", catalogue: "/resources", upload: "/submit" } as const;
    const labels = { scanner: "Opening the Component Scanner.", dashboard: "Opening your dashboard.", catalogue: "Opening the resource catalogue.", upload: "Opening note submission." } as const;
    addAssistantMessage(labels[kind]);
    setOpen(false);
    setLocation(routes[kind]);
    return true;
  }, [addAssistantMessage, setLocation, theme, toggleTheme]);

  const submitPrompt = useCallback((content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    if (runLocalCommand(trimmed)) {
      setInput("");
      return;
    }
    if (chat.isPending) return;
    const next = [...messages, { role: "user" as const, content: trimmed }];
    setMessages(next);
    setInput("");
    chat.mutate({ messages: next.slice(-12) });
  }, [chat, messages, runLocalCommand]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    submitPrompt(input);
  };

  const clear = () => {
    setMessages([welcome]);
    setInput("");
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const recognitionWindow = window as typeof window & { SpeechRecognition?: BrowserRecognitionConstructor; webkitSpeechRecognition?: BrowserRecognitionConstructor };
    const Recognition = recognitionWindow.SpeechRecognition ?? recognitionWindow.webkitSpeechRecognition;
    if (!Recognition) {
      addAssistantMessage("Voice commands are not available in this browser. Use the quick actions or type a command instead.");
      return;
    }
    const recognition = new Recognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = event => {
      const transcript = event.results[event.resultIndex]?.[0]?.transcript?.trim() ?? "";
      setListening(false);
      if (transcript) {
        setInput(transcript);
        submitPrompt(transcript);
      }
    };
    recognition.onerror = event => {
      setListening(false);
      if (event.error !== "aborted") addAssistantMessage("I could not hear that command. Try again, use a quick action, or type it instead.");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      addAssistantMessage("Voice commands could not start here. Use the quick actions or type a command instead.");
    }
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  // The scanner deliberately keeps the existing no-overlap behavior for mobile camera controls.
  if (location.startsWith("/component-scanner")) return null;

  return <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-3" aria-label="UIT assistant and quick commands">
    <section id="academic-assistant-window" className={`pointer-events-auto w-[min(25rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all duration-200 dark:border-gray-700 dark:bg-gray-800 ${open ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`} aria-hidden={!open}>
      <header className="flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-900 px-4 py-3 text-white"><div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-xl bg-white/10"><Zap size={16} /></span><div><p className="text-sm font-bold">UIT Quick Assistant</p><p className="text-[11px] text-blue-100">Instant commands · voice · academic help</p></div></div><div className="flex items-center gap-1"><button type="button" onClick={clear} className="rounded-lg px-2 py-1 text-xs text-blue-100 hover:bg-white/10">Reset</button><button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10" aria-label="Close quick assistant"><X size={16} /></button></div></header>
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900"><p className="mb-2 text-[11px] font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400">Try a quick command</p><div className="flex flex-wrap gap-2">{quickCommands.map(command => { const Icon = command.icon; return <button key={command.label} type="button" onClick={() => submitPrompt(command.prompt)} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50 dark:border-indigo-900 dark:bg-gray-800 dark:text-indigo-200 dark:hover:bg-indigo-950/45"><Icon size={13} />{command.label}</button>; })}</div></div>
      <div className="h-72 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-gray-900" aria-live="polite">{messages.map((message, index) => <div key={`${message.role}-${index}`} className={`flex gap-2 ${message.role === "user" ? "flex-row-reverse" : ""}`}><span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg ${message.role === "assistant" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200" : "bg-slate-200 text-slate-700 dark:bg-gray-700 dark:text-gray-200"}`}>{message.role === "assistant" ? <Bot size={15} /> : <UserRound size={15} />}</span><p className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm leading-5 ${message.role === "assistant" ? "rounded-tl-sm bg-white text-slate-700 shadow-sm dark:bg-gray-800 dark:text-gray-200" : "rounded-tr-sm bg-indigo-600 text-white"}`}>{message.content}</p></div>)}{chat.isPending ? <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-gray-400"><Bot size={14} />Academic help is thinking…</div> : null}<div ref={endRef} /></div>
      <form onSubmit={submit} className="flex gap-2 border-t border-slate-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800"><label className="sr-only" htmlFor="academic-chat-input">Type a quick command or ask the assistant</label><input id="academic-chat-input" value={input} onChange={event => setInput(event.target.value)} maxLength={1200} placeholder="Try: Open scanner or turn on dark mode" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-gray-700 dark:bg-gray-900 dark:text-white" /><button type="button" onClick={toggleVoice} className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition ${listening ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/45 dark:text-rose-200" : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/45 dark:text-indigo-200"}`} aria-label={listening ? "Stop voice command" : "Start voice command"} aria-pressed={listening}>{listening ? <CirclePower size={17} /> : <Mic size={17} />}</button><button type="submit" disabled={!input.trim() || chat.isPending} className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-50" aria-label="Send assistant request"><Send size={16} /></button></form>
    </section>
    <button type="button" onClick={() => setOpen(value => !value)} className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-xl transition hover:-translate-y-1 hover:shadow-2xl active:scale-[.97]" aria-expanded={open} aria-controls="academic-assistant-window">{open ? <ChevronDown size={19} /> : <MessageCircle size={19} />}{open ? "Minimize" : "Quick commands"}</button>
  </div>;
}
