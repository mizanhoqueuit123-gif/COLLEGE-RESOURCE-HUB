import DashboardLayout from "@/components/DashboardLayout";
import { MaterialRequestDialog } from "@/components/public/MaterialRequestDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getAcademicContext, getAcademicResourceHref } from "@/lib/componentAcademicContext";
import { trpc } from "@/lib/trpc";
import { AlertCircle, BookOpenCheck, Camera, CheckCircle2, CircuitBoard, ExternalLink, FileImage, FlaskConical, GraduationCap, ImagePlus, Info, ScanSearch, ShieldCheck, Sparkles, Upload, X } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
const MAX_ANALYSIS_DATA_URL_CHARS = 280_000;
const INITIAL_MAX_ANALYSIS_DIMENSION = 1024;
const MIN_ANALYSIS_DIMENSION = 360;
const ANALYSIS_JPEG_QUALITIES = [0.8, 0.68, 0.56];

type ObjectCategory = "electronics" | "vehicle" | "plant" | "device" | "general" | "uncertain";
type AnalysisResult = {
  analysisSource: "ai";
  objectCategory: ObjectCategory;
  title: string;
  objectType: string;
  confidence: "high" | "medium" | "low";
  summary: string;
  visibleDetails: Array<{ label: string; value: string }>;
  pinGuidance: Array<{ pin: string; function: string }>;
  technicalOrGeneralDetails: string;
  advantages: string[];
  limitations: string[];
  realWorldUses: string[];
  integrationContext: string;
  referenceSearchTerm: string;
  verificationSteps: string[];
  safetyNote: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textValue(value: unknown, fallback = "", maxLength = 1000) {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, maxLength).trim() : "";
  return text || fallback;
}

function normalizeDetails(value: unknown, summary: string) {
  if (!Array.isArray(value)) return [{ label: "Gemini response", value: textValue(summary, "Gemini returned a visual analysis.", 260) }];
  const details = value.map((detail, index) => {
    if (typeof detail === "string") return { label: index === 0 ? "Gemini observation" : `Gemini observation ${index + 1}`, value: textValue(detail, "", 260) };
    if (isRecord(detail)) return { label: textValue(detail.label ?? detail.name, `Gemini observation ${index + 1}`, 80), value: textValue(detail.value ?? detail.description ?? detail.detail, "", 260) };
    return { label: "", value: "" };
  }).filter(detail => detail.label && detail.value).slice(0, 6);
  return details.length ? details : [{ label: "Gemini response", value: textValue(summary, "Gemini returned a visual analysis.", 260) }];
}

function normalizePins(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((pin, index) => {
    if (typeof pin === "string") return { pin: `Pin guidance ${index + 1}`, function: textValue(pin, "", 240) };
    if (isRecord(pin)) return { pin: textValue(pin.pin ?? pin.name ?? pin.label, `Pin guidance ${index + 1}`, 80), function: textValue(pin.function ?? pin.description ?? pin.value, "", 240) };
    return { pin: "", function: "" };
  }).filter(pin => pin.pin && pin.function).slice(0, 20);
}

function normalizeTechnicalPoints(value: unknown, fallback: string) {
  const points = Array.isArray(value) ? value.map(point => textValue(point, "", 260)).filter(Boolean).slice(0, 4) : typeof value === "string" ? value.split(/\n|[;•]/).map(point => textValue(point.replace(/^[-*\d.)\s]+/, ""), "", 260)).filter(Boolean).slice(0, 4) : [];
  return points.length ? points : [fallback];
}

/** Converts a successful live scanner result into the exact, fully renderable result-card shape. */
function normalizeLiveScannerResult(value: unknown): AnalysisResult {
  if (!isRecord(value) || value.analysisSource !== "ai") throw new Error("The live analyzer did not return a usable result.");
  const categories: ObjectCategory[] = ["electronics", "vehicle", "plant", "device", "general", "uncertain"];
  const objectCategory = categories.includes(value.objectCategory as ObjectCategory) ? value.objectCategory as ObjectCategory : "general";
  const title = textValue(value.title, "Gemini visual analysis", 110);
  const summary = textValue(value.summary ?? value.description, "Gemini returned a concise visual analysis. Verify visible details before acting.", 800);
  const confidence = value.confidence === "high" || value.confidence === "medium" || value.confidence === "low" ? value.confidence : "medium";
  const verificationSteps = Array.isArray(value.verificationSteps) ? value.verificationSteps.map(step => textValue(step, "", 260)).filter(Boolean).slice(0, 4) : [];
  return {
    analysisSource: "ai",
    objectCategory,
    title,
    objectType: textValue(value.objectType ?? value.type, "Visible object or component", 140),
    confidence,
    summary,
    visibleDetails: normalizeDetails(value.visibleDetails ?? value.details, summary),
    pinGuidance: objectCategory === "electronics" ? normalizePins(value.pinGuidance ?? value.pins ?? value.pinout) : [],
    technicalOrGeneralDetails: textValue(value.technicalOrGeneralDetails ?? value.details ?? value.description, summary, 1000),
    advantages: normalizeTechnicalPoints(value.advantages ?? value.benefits ?? value.strengths, "No item-specific advantage was included in the live analysis."),
    limitations: normalizeTechnicalPoints(value.limitations ?? value.disadvantages ?? value.drawbacks, "No item-specific limitation was included in the live analysis."),
    realWorldUses: normalizeTechnicalPoints(value.realWorldUses ?? value.real_world_uses ?? value.uses ?? value.applications, "No item-specific use was included in the live analysis."),
    integrationContext: textValue(value.integrationContext ?? value.integration_context ?? value.circuitIntegration ?? value.operationalContext ?? value.systemContext, "The live analysis did not provide a specific circuit or operational context.", 700),
    referenceSearchTerm: textValue(value.referenceSearchTerm, title, 180),
    verificationSteps: verificationSteps.length ? verificationSteps : ["Compare visible markings and distinctive features with a reliable official or expert reference."],
    safetyNote: textValue(value.safetyNote, "Verify the identification and exact specifications through reliable documentation before making safety-critical decisions.", 300),
  };
}

function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The selected image could not be read. Please choose another photo."));
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("The selected image could not be read. Please choose another photo."));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error("The selected image could not be prepared. Please choose another photo."));
    image.onload = () => resolve(image);
    image.src = dataUrl;
  });
}

/** Creates one temporary JPEG representation in browser memory; neither source nor derivative is persisted. */
async function prepareImageForAnalysis(file: File) {
  const source = await readDataUrl(file);
  const image = await loadImage(source);
  let scale = Math.min(1, INITIAL_MAX_ANALYSIS_DIMENSION / Math.max(1, image.naturalWidth, image.naturalHeight));
  let latest = source;
  for (let pass = 0; pass < 6; pass += 1) {
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare this image for analysis.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    for (const quality of ANALYSIS_JPEG_QUALITIES) {
      latest = canvas.toDataURL("image/jpeg", quality);
      if (latest.length <= MAX_ANALYSIS_DATA_URL_CHARS) return latest;
    }
    if (Math.max(width, height) <= MIN_ANALYSIS_DIMENSION) break;
    scale *= 0.7;
  }
  if (latest.length <= MAX_ANALYSIS_DATA_URL_CHARS) return latest;
  throw new Error("The image could not be prepared for one analysis request. Please try a clear, close-up photo.");
}

function friendlyAnalysisError(error: unknown) {
  const raw = error instanceof Error ? error.message.trim() : "";
  if (/unable to transform response from server|failed to transform.*response|transformer/i.test(raw)) return "Live Gemini returned a response that could not be prepared for display. Please retry in a moment; your image was not saved.";
  if (/live visual analysis is temporarily unavailable/i.test(raw)) return "Live Gemini visual analysis did not complete. Please retry in a moment; no analysis result was created and your image was not saved.";
  if (/analysis request timed out/i.test(raw)) return "Live Gemini visual analysis took too long to respond. Please retry with a clear, close-up image; your image was not saved.";
  if (/unexpected token.*<|<html|not valid json|json parse/i.test(raw)) return "The analyzer returned an unexpected response. Please try again in a moment; your image was not saved.";
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(raw)) return "The analyzer could not be reached. Check your connection and try again; your image was not saved.";
  return raw || "Live Gemini visual analysis could not complete this scan. Please try again with a clearer image.";
}

function confidenceStyle(confidence: AnalysisResult["confidence"]) {
  if (confidence === "high") return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200";
  if (confidence === "medium") return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/45 dark:text-amber-200";
  return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/45 dark:text-rose-200";
}

function categoryLabel(category: ObjectCategory) {
  return ({ electronics: "Electronics", vehicle: "Vehicle", plant: "Plant", device: "Device", general: "General object", uncertain: "Uncertain" } as const)[category];
}

function withClientTimeout<T>(task: Promise<T>, timeoutMs = 45_000) {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Analysis request timed out")), timeoutMs);
    task.then(
      value => { clearTimeout(timeout); resolve(value); },
      error => { clearTimeout(timeout); reject(error); },
    );
  });
}

function primaryUseLine(result: AnalysisResult) {
  const firstSentence = result.technicalOrGeneralDetails.split(/(?<=[.!?])\s/)[0]?.trim();
  return textValue(firstSentence, result.objectType, 200);
}

function ResultPanel({ result }: { result: AnalysisResult }) {
  const electronicsResult = result.objectCategory === "electronics";
  const referenceHref = `https://www.google.com/search?q=${encodeURIComponent(`${result.referenceSearchTerm} official datasheet`)}`;
  const primaryUse = primaryUseLine(result);
  const academicContext = electronicsResult ? getAcademicContext({ title: result.title, objectType: result.objectType, summary: result.summary, details: result.technicalOrGeneralDetails }) : null;
  const relatedMaterialsInput = useMemo(() => ({ query: (academicContext?.resourceQuery || result.referenceSearchTerm || result.title).slice(0, 80), branchSlug: electronicsResult ? "aeie" : undefined, page: 1, pageSize: 3, order: "recent" as const }), [academicContext?.resourceQuery, electronicsResult, result.referenceSearchTerm, result.title]);
  const relatedMaterials = trpc.public.resources.useQuery(relatedMaterialsInput, { staleTime: 60_000, refetchOnWindowFocus: false });
  const [requestOpen, setRequestOpen] = useState(false);
  const [materialRequestSent, setMaterialRequestSent] = useState(false);
  const hasLocalNotes = Boolean(relatedMaterials.data?.items.length);

  return <div aria-live="polite">
    <div className="mb-5 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
      <CheckCircle2 className="mt-0.5 shrink-0" size={17} />
      <span><strong>Live Gemini visual analysis:</strong> the structured result below was generated from the submitted image.</span>
    </div>
    <section aria-label="Key takeaways" className="mb-5 overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 shadow-sm dark:border-indigo-900 dark:from-indigo-950/45 dark:via-gray-900 dark:to-sky-950/30">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 px-4 py-3 dark:border-indigo-900"><span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-indigo-700 dark:text-indigo-200"><Sparkles size={15} />Key takeaways</span><Badge variant="outline" className={confidenceStyle(result.confidence)}>{result.confidence} confidence</Badge></div>
      <div className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"><div><p className="text-sm font-semibold text-slate-900 dark:text-white">{result.title}</p><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-gray-300">{result.objectType} · {categoryLabel(result.objectCategory)}</p></div><p className="flex gap-2 text-sm leading-5 text-slate-700 dark:text-gray-200"><CircuitBoard className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" size={16} /><span><strong>Quick note:</strong> {primaryUse}</span></p></div>
    </section>
    <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-gray-700 sm:flex-row sm:items-start">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Step 2 · Review carefully</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white">{result.title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-300">{result.objectType}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/45 dark:text-indigo-200">{categoryLabel(result.objectCategory)}</Badge>
        <Badge variant="outline" className={confidenceStyle(result.confidence)}>{result.confidence} confidence</Badge>
      </div>
    </div>
    <p className="mt-5 text-sm leading-6 text-slate-700 dark:text-gray-200">{result.summary}</p>
    <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-900">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><FileImage size={15} />Visible details</p>
      <dl className="mt-3 divide-y divide-slate-200 dark:divide-gray-700">
        {result.visibleDetails.map((detail, index) => <div className="grid gap-2 py-3 sm:grid-cols-[9rem_1fr]" key={`${detail.label}-${index}`}><dt className="inline-flex items-start gap-2 font-semibold text-slate-800 dark:text-white"><FileImage className="mt-0.5 shrink-0 text-indigo-500 dark:text-indigo-300" size={14} />{detail.label}</dt><dd className="text-sm leading-6 text-slate-600 dark:text-gray-300">{detail.value}</dd></div>)}
      </dl>
    </div>
    {electronicsResult ? <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-900">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><CircuitBoard size={15} />Pin guidance</p>
      {result.pinGuidance.length ? <dl className="mt-3 divide-y divide-slate-200 dark:divide-gray-700">
        {result.pinGuidance.map((pin, index) => <div className="grid gap-2 py-3 sm:grid-cols-[9rem_1fr]" key={`${pin.pin}-${index}`}><dt className="inline-flex items-start gap-2 font-semibold text-slate-800 dark:text-white"><CircuitBoard className="mt-0.5 shrink-0 text-indigo-500 dark:text-indigo-300" size={14} />{pin.pin}</dt><dd className="text-sm leading-6 text-slate-600 dark:text-gray-300">{pin.function}</dd></div>)}
      </dl> : <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">No safe pin guidance could be verified from the visible image. Use the exact manufacturer datasheet.</p>}
    </div> : null}
    <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><BookOpenCheck size={15} />{electronicsResult ? "Technical reference notes" : "Reference notes"}</p>
      <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-gray-200">{result.technicalOrGeneralDetails}</p>
    </div>
    <section aria-label="Universal technical breakdown" className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-indigo-700 dark:text-indigo-200"><Sparkles size={15} />Universal technical breakdown</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <TechnicalList title="Advantages" icon={<CheckCircle2 className="text-emerald-600 dark:text-emerald-300" size={16} />} points={result.advantages} />
        <TechnicalList title="Limitations" icon={<AlertCircle className="text-amber-600 dark:text-amber-300" size={16} />} points={result.limitations} />
        <TechnicalList title="Practical real-world uses" icon={<BookOpenCheck className="text-indigo-600 dark:text-indigo-300" size={16} />} points={result.realWorldUses} />
        <div className="rounded-xl border border-indigo-100 bg-white/85 p-3 dark:border-indigo-900 dark:bg-gray-900/80"><p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><CircuitBoard className="text-indigo-600 dark:text-indigo-300" size={16} />Circuit / operational context</p><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-gray-300">{result.integrationContext}</p></div>
      </div>
    </section>
    <section aria-label="Related college materials" className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><BookOpenCheck size={15} />Related UIT study materials</p>
      {relatedMaterials.isLoading ? <p className="mt-3 text-sm text-slate-600 dark:text-gray-300">Checking approved college notes…</p> : hasLocalNotes ? <div className="mt-3 grid gap-2">{relatedMaterials.data?.items.slice(0, 3).map(resource => <a key={resource.id} href={`/resource/${encodeURIComponent(resource.slug)}`} className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:hover:border-indigo-800 dark:hover:bg-indigo-950/35"><span className="min-w-0 truncate">{resource.title}</span><ExternalLink className="shrink-0 text-indigo-600 dark:text-indigo-300" size={15} /></a>)}</div> : <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-800"><p className="text-sm font-semibold text-slate-800 dark:text-white">No approved college PDF currently matches this component.</p><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-gray-300">The live Gemini technical breakdown above remains available for study. You can request notes or check a manufacturer reference.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><button type="button" onClick={() => setRequestOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"><BookOpenCheck size={16} />Request Notes for this Component</button><a href={referenceHref} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-900 dark:bg-gray-900 dark:text-indigo-200 dark:hover:bg-indigo-950/35"><ExternalLink size={16} />Search official datasheet</a></div></div>}
    </section>
    {!hasLocalNotes && materialRequestSent ? <section aria-label="Instant AI Study Breakdown" className="mt-5 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-cyan-50 p-4 shadow-sm dark:border-emerald-900 dark:from-emerald-950/25 dark:via-gray-900 dark:to-cyan-950/20">
      <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"><Sparkles size={18} /></span><div><p className="text-xs font-bold uppercase tracking-[.14em] text-emerald-800 dark:text-emerald-200">Instant AI Study Breakdown</p><h3 className="mt-1 font-semibold text-slate-900 dark:text-white">Your request is sent—continue studying now.</h3><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-gray-300">This guide is derived from the live Gemini scan already shown above; no second image analysis or stored scan record is created.</p></div></div>
      <div className="mt-4 grid gap-3 md:grid-cols-3"><div className="rounded-xl border border-emerald-100 bg-white/85 p-3 dark:border-emerald-900 dark:bg-gray-900/80"><p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><CircuitBoard className="text-emerald-600 dark:text-emerald-300" size={16} />Working principle</p><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-gray-300">{result.technicalOrGeneralDetails}</p></div><div className="rounded-xl border border-emerald-100 bg-white/85 p-3 dark:border-emerald-900 dark:bg-gray-900/80"><p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><CircuitBoard className="text-emerald-600 dark:text-emerald-300" size={16} />Pin configuration</p>{result.pinGuidance.length ? <ul className="mt-2 grid gap-2 text-sm leading-5 text-slate-600 dark:text-gray-300">{result.pinGuidance.slice(0, 3).map((pin, index) => <li key={`${pin.pin}-${index}`}><strong className="text-slate-800 dark:text-white">{pin.pin}:</strong> {pin.function}</li>)}</ul> : <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-gray-300">No safe pin configuration was visible. Confirm the exact manufacturer datasheet before wiring.</p>}</div><TechnicalList title="Practical lab uses" icon={<FlaskConical className="text-emerald-600 dark:text-emerald-300" size={16} />} points={result.realWorldUses} /></div>
    </section> : null}
    {academicContext ? <section aria-label="Academic Curriculum Match" className="mt-5 rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50 via-white to-indigo-50 p-4 shadow-sm dark:border-cyan-900 dark:from-cyan-950/30 dark:via-gray-900 dark:to-indigo-950/30">
      <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-200"><GraduationCap size={19} /></span><div><p className="text-xs font-bold uppercase tracking-[.14em] text-cyan-800 dark:text-cyan-200">Academic Curriculum Match</p><h3 className="mt-1 font-semibold text-slate-900 dark:text-white">B.Tech AEIE component relevance.</h3><p className="mt-2 text-sm leading-6 text-slate-700 dark:text-gray-200">{academicContext.focus}</p></div></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-cyan-100 bg-white/80 p-3 dark:border-cyan-900/70 dark:bg-gray-900/80"><p className="text-[11px] font-bold uppercase tracking-[.12em] text-cyan-800 dark:text-cyan-200">Target B.Tech year</p><p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{academicContext.targetYear}</p><p className="mt-1 text-xs text-slate-600 dark:text-gray-300">{academicContext.targetSemester} · {academicContext.programme}</p></div><div className="rounded-xl border border-cyan-100 bg-white/80 p-3 dark:border-cyan-900/70 dark:bg-gray-900/80"><p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.12em] text-cyan-800 dark:text-cyan-200"><FlaskConical size={14} />Relevant practical experiment</p><p className="mt-1 text-sm leading-6 text-slate-700 dark:text-gray-200">{academicContext.practicalExperiment}</p></div></div>
      <div className="mt-4"><p className="text-[11px] font-bold uppercase tracking-[.12em] text-cyan-800 dark:text-cyan-200">Subject match</p><div className="mt-2 flex flex-wrap gap-2">{academicContext.subjects.map(item => <span className="rounded-full border border-cyan-200 bg-white px-2.5 py-1 text-xs font-semibold text-cyan-800 dark:border-cyan-900 dark:bg-gray-900 dark:text-cyan-200" key={`${item.semester}-${item.subject}`}>{item.semester.replace("Semester ", "Sem ")} · {item.subject}</span>)}</div></div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2"><a href={getAcademicResourceHref(academicContext.resourceQuery)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-800"><BookOpenCheck size={17} />View College Notes for this Component</a><a href="/aeie-hub" className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-200 bg-white px-4 py-3 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-50 dark:border-cyan-900 dark:bg-gray-900 dark:text-cyan-200 dark:hover:bg-cyan-950/30"><GraduationCap size={17} />Explore AEIE Study Hub</a></div>
    </section> : null}
    <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
      <p className="flex gap-2 text-sm font-semibold text-amber-950 dark:text-amber-100"><Info className="mt-0.5 shrink-0" size={17} />Verify before acting</p>
      <ul className="mt-3 grid gap-2 text-sm leading-6 text-amber-900 dark:text-amber-100">{result.verificationSteps.map(step => <li className="flex gap-2" key={step}><CheckCircle2 className="mt-1 shrink-0 text-amber-600 dark:text-amber-300" size={15} />{step}</li>)}</ul>
      <p className="mt-3 border-t border-amber-200 pt-3 text-xs leading-5 text-amber-800 dark:border-amber-900 dark:text-amber-200">{result.safetyNote}</p>
    </div>
    <a href={referenceHref} target="_blank" rel="noreferrer" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"><BookOpenCheck size={17} />Search reliable references<ExternalLink size={15} /></a>
    <MaterialRequestDialog open={requestOpen} onOpenChange={setRequestOpen} onRequestSubmitted={() => setMaterialRequestSent(true)} initialValues={{ title: `${result.title} study notes`, subjectName: academicContext?.subjects[0]?.subject || result.objectType, details: `Requested from the Component Scanner for: ${result.title}.` }} />
  </div>;
}

function TechnicalList({ title, icon, points }: { title: string; icon: ReactNode; points: string[] }) {
  return <div className="rounded-xl border border-indigo-100 bg-white/85 p-3 dark:border-indigo-900 dark:bg-gray-900/80"><p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">{icon}{title}</p><ul className="mt-2 grid gap-1.5 text-sm leading-5 text-slate-600 dark:text-gray-300">{points.map((point, index) => <li className="flex gap-2" key={`${title}-${index}`}><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />{point}</li>)}</ul></div>;
}

/** Authenticated universal scanner. Native pickers and analysis preparation keep all images transient and out of persistent storage. */
export default function ComponentScanner() {
  usePageMeta({ title: "Universal Object Scanner | UIT Resource Hub", description: "Analyze visible electronics, vehicles, plants, devices, and general objects with cautious AI guidance.", noIndex: true });
  const uploadInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const scan = trpc.componentScanner.analyze.useMutation();
  const isAnalyzing = scan.isPending;

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const releaseSelectedImage = () => {
    setFile(null);
    if (uploadInput.current) uploadInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  };

  const selectFile = (nextFile: File | null) => {
    setFormError(null);
    setAnalysisResult(null);
    scan.reset();
    if (!nextFile) return;
    if (nextFile.type && !supportedTypes.includes(nextFile.type)) {
      const message = "Use a JPG, PNG, or WebP image. If your phone saves HEIC photos, choose JPEG/Most Compatible in its camera settings.";
      setFormError(message);
      toast.error(message);
      return;
    }
    setFile(nextFile);
  };

  const clearPickerFeedback = () => setFormError(null);

  const analyze = async () => {
    if (!file) {
      const message = "Choose or capture an image before starting an analysis.";
      setFormError(message);
      toast.error(message);
      return;
    }
    setFormError(null);
    setAnalysisResult(null);
    try {
      const imageDataUrl = await prepareImageForAnalysis(file);
      const response = await withClientTimeout(scan.mutateAsync({ imageDataUrl, hint: hint.trim() || undefined, fileName: file.name }));
      setAnalysisResult(normalizeLiveScannerResult(response));
      releaseSelectedImage();
    } catch (error) {
      setAnalysisResult(null);
      const message = friendlyAnalysisError(error);
      setFormError(message);
      toast.error(message);
    }
  };

  const clearScan = () => {
    releaseSelectedImage();
    setHint("");
    setFormError(null);
    setAnalysisResult(null);
    scan.reset();
  };

  const result = analysisResult;

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-28 sm:pb-10">
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 px-6 py-10 text-white shadow-xl shadow-indigo-950/20 sm:px-10 sm:py-14">
      <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border border-cyan-200/15" />
      <div className="absolute bottom-8 right-12 hidden h-16 w-40 border border-dashed border-cyan-200/30 lg:block" />
      <div className="relative max-w-3xl"><p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-cyan-100"><ScanSearch size={14} />Universal visual analysis</p><h1 className="mt-5 font-display text-4xl font-semibold tracking-[-.04em] text-white sm:text-5xl">Universal Object &amp; Component Scanner</h1><p className="mt-5 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">Use your native camera or gallery to analyze electronics, vehicles, plants, devices, and everyday objects. Clear visual markings produce the most useful result.</p><div className="mt-6 flex flex-wrap gap-2">{["Native camera", "Gallery upload", "No platform storage", "Live Gemini analysis"].map(item => <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50" key={item}>{item}</span>)}</div></div>
    </section>

    <section className="mt-7 grid gap-6 xl:grid-cols-[.94fr_1.06fr]">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-gray-700 dark:bg-gray-800 sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Step 1 · Choose an image</p><h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white">Use your device camera or gallery.</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-gray-300">For components, include the full marking and pins. For other objects, include badges, labels, and distinguishing details.</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/45 dark:text-indigo-300"><Camera size={21} /></span></div>
        <input id="scanner-upload-input" ref={uploadInput} type="file" accept="image/*" className="sr-only" onClick={clearPickerFeedback} onChange={event => selectFile(event.target.files?.[0] || null)} />
        <input id="scanner-camera-input" ref={cameraInput} type="file" accept="image/*" capture="environment" className="sr-only" onClick={clearPickerFeedback} onChange={event => selectFile(event.target.files?.[0] || null)} />
        {previewUrl ? <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-gray-700 dark:bg-gray-900"><div className="aspect-[4/3] bg-slate-950"><img src={previewUrl} alt="Selected image for analysis" className="h-full w-full object-contain" /></div><div className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{file?.name}</p><p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{file ? `${Math.max(1, Math.round(file.size / 1024))} KB · ready to optimize and analyze` : ""}</p></div><Button type="button" variant="outline" onClick={clearScan} disabled={isAnalyzing} className="border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"><X className="mr-2" size={15} />Clear</Button></div></div> : <div className="mt-6 grid min-h-60 place-items-center rounded-2xl border border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50 to-sky-50 p-6 text-center dark:border-indigo-900 dark:from-indigo-950/35 dark:to-sky-950/25"><div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm dark:bg-gray-800 dark:text-indigo-300"><ImagePlus size={22} /></span><p className="mt-3 font-semibold text-slate-800 dark:text-white">One clear object, one useful scan</p><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-500 dark:text-gray-300">Use your phone camera or choose a gallery image. Before analysis, the app automatically creates a compact temporary copy—no manual resize or compression is required.</p></div></div>}
        <div className="relative z-10 mt-5 grid touch-manipulation gap-3 scroll-mb-28 sm:grid-cols-2"><label htmlFor="scanner-camera-input" className={`flex h-11 cursor-pointer items-center justify-center rounded-md border border-indigo-200 px-4 text-sm font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-indigo-950/40 ${isAnalyzing ? "pointer-events-none opacity-50" : ""}`}><Camera className="mr-2" size={17} />Use device camera</label><label htmlFor="scanner-upload-input" className={`flex h-11 cursor-pointer items-center justify-center rounded-md border border-indigo-200 px-4 text-sm font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-indigo-950/40 ${isAnalyzing ? "pointer-events-none opacity-50" : ""}`}><Upload className="mr-2" size={17} />Upload photo</label></div>
        <label htmlFor="scanner-upload-input" className={`mt-2 inline-flex h-auto cursor-pointer items-center px-0 text-xs text-slate-500 underline underline-offset-4 hover:text-indigo-700 dark:text-gray-400 dark:hover:text-indigo-200 ${isAnalyzing ? "pointer-events-none opacity-50" : ""}`}>Open gallery or files instead</label>
        <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-gray-200">Optional context<Input value={hint} maxLength={140} onChange={event => setHint(event.target.value)} placeholder="Example: label says BC547, or this may be a car" className="mt-2 border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-900" /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Context is unverified. The image remains the primary evidence.</span></label>
        <Button type="button" onClick={() => void analyze()} disabled={!file || isAnalyzing} className="mt-5 h-11 w-full bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"><Sparkles className="mr-2" size={17} />{isAnalyzing ? "Preparing and analyzing your image…" : "Analyze image"}</Button>
        {formError ? <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm leading-5 text-rose-800 dark:border-rose-900 dark:bg-rose-950/35 dark:text-rose-200"><AlertCircle className="mt-0.5 shrink-0" size={17} />{formError}</p> : null}
        <p className="mt-4 flex gap-2 text-xs leading-5 text-slate-500 dark:text-gray-400"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" size={15} />Your original stays in browser memory. One compact temporary analysis image is sent, then discarded; neither is written to UIT Resource Hub storage or its database.</p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-gray-700 dark:bg-gray-800 sm:p-7">{result ? <ResultPanel result={result} /> : <div className="grid min-h-[28rem] place-items-center text-center"><div className="max-w-sm"><span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/45 dark:text-indigo-300"><CircuitBoard size={28} /></span><h2 className="mt-5 font-display text-2xl font-semibold text-slate-900 dark:text-white">Your analysis will appear here.</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">A completed scan renders the live Gemini response as visible evidence, confidence, guidance, and verification steps. Provider failures remain visible as an error rather than an invented result.</p><div className="mt-6 grid gap-3 text-left"><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-900"><FileImage className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" size={17} /><p className="text-xs leading-5 text-slate-600 dark:text-gray-300">Best result: include readable labels, badges, markings, and the full object.</p></div><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-900"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" size={17} /><p className="text-xs leading-5 text-slate-600 dark:text-gray-300">For unclear images, the live analyzer is designed to say “Uncertain” rather than guess.</p></div></div></div></div>}</div>
    </section>
  </div></DashboardLayout>;
}
