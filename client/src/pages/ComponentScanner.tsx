import DashboardLayout from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePageMeta } from "@/hooks/usePageMeta";
import { trpc } from "@/lib/trpc";
import { AlertCircle, BookOpenCheck, Camera, CheckCircle2, CircuitBoard, ExternalLink, FileImage, ImagePlus, Info, ScanSearch, ShieldCheck, Sparkles, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
const MAX_ANALYSIS_DATA_URL_CHARS = 5_800_000;
const INITIAL_MAX_ANALYSIS_DIMENSION = 2200;
const MIN_ANALYSIS_DIMENSION = 720;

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
  for (let pass = 0; pass < 5; pass += 1) {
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
    for (const quality of [0.92, 0.84, 0.76]) {
      latest = canvas.toDataURL("image/jpeg", quality);
      if (latest.length <= MAX_ANALYSIS_DATA_URL_CHARS) return latest;
    }
    if (Math.max(width, height) <= MIN_ANALYSIS_DIMENSION) break;
    scale *= 0.72;
  }
  if (latest.length <= MAX_ANALYSIS_DATA_URL_CHARS) return latest;
  throw new Error("The image could not be prepared for one analysis request. Please try a clear, close-up photo.");
}

function friendlyAnalysisError(error: unknown) {
  const raw = error instanceof Error ? error.message.trim() : "";
  if (/unexpected token.*<|<html|not valid json|json parse/i.test(raw)) return "The analyzer returned an unexpected response. Please try again in a moment; your image was not saved.";
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(raw)) return "The analyzer could not be reached. Check your connection and try again; your image was not saved.";
  return raw || "The analyzer could not complete this scan. Please try again with a clearer image.";
}

function confidenceStyle(confidence: "high" | "medium" | "low") {
  if (confidence === "high") return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200";
  if (confidence === "medium") return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/45 dark:text-amber-200";
  return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/45 dark:text-rose-200";
}

function categoryLabel(category: "electronics" | "vehicle" | "plant" | "device" | "general" | "uncertain") {
  return ({ electronics: "Electronics", vehicle: "Vehicle", plant: "Plant", device: "Device", general: "General object", uncertain: "Uncertain" } as const)[category];
}

type FallbackResult = {
  analysisSource: "fallback";
  objectCategory: "electronics" | "vehicle" | "plant" | "device" | "general" | "uncertain";
  title: string;
  objectType: string;
  confidence: "low";
  summary: string;
  visibleDetails: Array<{ label: string; value: string }>;
  pinGuidance: Array<{ pin: string; function: string }>;
  technicalOrGeneralDetails: string;
  referenceSearchTerm: string;
  verificationSteps: string[];
  safetyNote: string;
};

function clientFallback(hint: string, fileName: string): FallbackResult {
  const clues = `${hint} ${fileName}`.toLowerCase();
  const base = { analysisSource: "fallback" as const, confidence: "low" as const, safetyNote: "This fallback is not a verified image identification. Verify facts through reliable official or expert sources before acting." };
  if (/(bc547|transistor|bjt|mosfet|\bfet\b)/.test(clues)) return { ...base, objectCategory: "electronics", title: "Transistor reference guide — not photo-verified", objectType: "Unverified transistor or switching component", summary: "Live analysis was unavailable. This low-confidence learning guide uses the typed context or image filename only; it does not identify the selected image.", visibleDetails: [{ label: "Visible-marking check", value: "Read the complete package code and capture a straight-on image of the leads." }, { label: "Filename/context clue", value: fileName || hint || "No usable clue supplied" }], pinGuidance: [{ pin: "Package leads", function: "Do not assume lead order. Compare the exact marking and orientation with the manufacturer datasheet." }], technicalOrGeneralDetails: "Transistor families can look similar but use different lead orders and electrical limits. Confirm the exact part before wiring or applying power.", referenceSearchTerm: "transistor package marking manufacturer datasheet", verificationSteps: ["Read the complete body marking.", "Confirm the package orientation.", "Verify pin order with a datasheet before applying power."] };
  if (/(\bic\b|integrated.?circuit|microchip|op.?amp|555|lm358|74hc|74ls|esp32|arduino)/.test(clues)) return { ...base, objectCategory: "electronics", title: "IC or development-board reference guide — not photo-verified", objectType: "Unverified integrated circuit or electronic board", summary: "Live analysis was unavailable. This low-confidence guide uses the typed context or image filename only and does not verify the component in the selected image.", visibleDetails: [{ label: "Visible-marking check", value: "Record the full top-side code, package style, and board silkscreen." }, { label: "Filename/context clue", value: fileName || hint || "No usable clue supplied" }], pinGuidance: [{ pin: "Pin mapping", function: "Use the exact package and manufacturer documentation; similar ICs and boards can have different functions and voltage limits." }], technicalOrGeneralDetails: "IC identification requires the complete marking, package, and often a manufacturer logo. Use the verified datasheet before connecting power or peripherals.", referenceSearchTerm: "integrated circuit top marking manufacturer datasheet", verificationSteps: ["Read every top-side marking.", "Match the package and manufacturer logo.", "Verify supply voltage and pinout from the datasheet."] };
  if (/(resistor|\bohm\b|\d+k\b|\d+m\b)/.test(clues)) return { ...base, objectCategory: "electronics", title: "Resistor reference guide — not photo-verified", objectType: "Unverified passive electronic component", summary: "Live analysis was unavailable. This low-confidence guide uses the typed context or filename only and does not read the selected component’s bands or markings.", visibleDetails: [{ label: "What to check", value: "Record colour bands, printed codes, package size, and any power-rating markings." }, { label: "Filename/context clue", value: fileName || hint || "No usable clue supplied" }], pinGuidance: [], technicalOrGeneralDetails: "Resistors are non-polarized, but resistance, tolerance, power rating, and package type must be verified with markings, a meter, or a supplier datasheet.", referenceSearchTerm: "resistor color code package power rating reference", verificationSteps: ["Read colour bands or printed code.", "Measure resistance with power removed.", "Confirm power rating before installation."] };
  if (/(car|vehicle|automobile|sedan|suv|truck|motorcycle|bike)/.test(clues)) return { ...base, objectCategory: "vehicle", title: "Vehicle reference guide — not photo-verified", objectType: "Unverified road vehicle", summary: "Live analysis was unavailable. This low-confidence vehicle guide uses the typed context or image filename only, not the image, and does not establish make, model, year, or history.", visibleDetails: [{ label: "What to check", value: "Look for manufacturer and model badges, body style, and official specification labels." }, { label: "Filename/context clue", value: fileName || hint || "No usable clue supplied" }], pinGuidance: [], technicalOrGeneralDetails: "Vehicle specifications vary by make, model, year, market, and options. Use official manufacturer materials or authorized records for factual details.", referenceSearchTerm: "vehicle make model official specifications", verificationSteps: ["Record every visible badge.", "Compare against official model materials.", "Use authorized sources for vehicle history or registration details."] };
  if (/(plant|leaf|flower|tree|herb)/.test(clues)) return { ...base, objectCategory: "plant", title: "Plant observation guide — not photo-verified", objectType: "Unverified plant or botanical specimen", summary: "Live analysis was unavailable. This low-confidence observation guide uses the typed context or image filename only and does not identify the selected specimen.", visibleDetails: [{ label: "What to observe", value: "Record leaf arrangement, edges, flowers, fruit, bark, location, and season." }, { label: "Filename/context clue", value: fileName || hint || "No usable clue supplied" }], pinGuidance: [], technicalOrGeneralDetails: "Plant identification requires multiple traits and can be unsafe when look-alike species are confused. Do not handle or consume an unverified specimen.", referenceSearchTerm: "plant identification local field guide", verificationSteps: ["Capture leaves and flowers from multiple angles.", "Record location and season.", "Confirm with a local field guide or qualified expert."] };
  return { ...base, objectCategory: "general", title: "General object reference guide — not photo-verified", objectType: "Unverified object", summary: "Live analysis was unavailable. This structured guide keeps the scan usable, but it does not identify the selected image.", visibleDetails: [{ label: "Helpful next image", value: "Show readable labels, distinctive features, and the full object in even lighting." }, { label: "Filename/context clue", value: fileName || hint || "No usable clue supplied" }], pinGuidance: [], technicalOrGeneralDetails: "A reliable identification needs enough visible context to compare against trustworthy references. Avoid safety-critical decisions from an unverified image result.", referenceSearchTerm: "object visible marking reliable reference", verificationSteps: ["Take a clear front and back image.", "Include labels and identifying marks.", "Compare with reliable official or expert references."] };
}

function withClientTimeout<T>(task: Promise<T>, timeoutMs = 22_000) {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Analysis request timed out")), timeoutMs);
    task.then(value => { clearTimeout(timeout); resolve(value); }, error => { clearTimeout(timeout); reject(error); });
  });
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
  const [fallbackResult, setFallbackResult] = useState<FallbackResult | null>(null);
  const scan = trpc.componentScanner.analyze.useMutation();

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
    setFallbackResult(null);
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

  const clearPickerFeedback = () => {
    setFormError(null);
    setFallbackResult(null);
  };
  const analyze = async () => {
    if (!file) {
      const message = "Choose or capture an image before starting an analysis.";
      setFormError(message);
      toast.error(message);
      return;
    }
    setFormError(null);
    setFallbackResult(null);
    try {
      const imageDataUrl = await prepareImageForAnalysis(file);
      try {
        await withClientTimeout(scan.mutateAsync({ imageDataUrl, hint: hint.trim() || undefined, fileName: file.name }));
      } catch {
        scan.reset();
        setFallbackResult(clientFallback(hint, file.name));
        toast.info("Live analysis is unavailable. Showing a safe fallback reference guide instead.");
      }
      releaseSelectedImage();
    } catch (error) {
      const message = friendlyAnalysisError(error);
      setFormError(message);
      toast.error(message);
    }
  };
  const clearScan = () => {
    releaseSelectedImage();
    setHint("");
    setFormError(null);
    setFallbackResult(null);
    scan.reset();
  };

  const result = fallbackResult ?? scan.data;
  const referenceHref = result ? `https://www.google.com/search?q=${encodeURIComponent(result.referenceSearchTerm)}` : "#";
  const electronicsResult = result?.objectCategory === "electronics";

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-28 sm:pb-10">
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 px-6 py-10 text-white shadow-xl shadow-indigo-950/20 sm:px-10 sm:py-14"><div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border border-cyan-200/15" /><div className="absolute bottom-8 right-12 hidden h-16 w-40 border border-dashed border-cyan-200/30 lg:block" /><div className="relative max-w-3xl"><p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-cyan-100"><ScanSearch size={14} />Universal visual analysis</p><h1 className="mt-5 font-display text-4xl font-semibold tracking-[-.04em] text-white sm:text-5xl">Universal Object &amp; Component Scanner</h1><p className="mt-5 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">Use your native camera or gallery to analyze electronics, vehicles, plants, devices, and everyday objects. Clear visual markings produce the most useful result.</p><div className="mt-6 flex flex-wrap gap-2">{["Native camera", "Gallery upload", "No platform storage", "Cautious guidance"].map(item => <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50" key={item}>{item}</span>)}</div></div></section>

    <section className="mt-7 grid gap-6 xl:grid-cols-[.94fr_1.06fr]">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-gray-700 dark:bg-gray-800 sm:p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Step 1 · Choose an image</p><h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white">Use your device camera or gallery.</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-gray-300">For components, include the full marking and pins. For other objects, include badges, labels, and distinguishing details.</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/45 dark:text-indigo-300"><Camera size={21} /></span></div>
        <input id="scanner-upload-input" ref={uploadInput} type="file" accept="image/*" className="sr-only" onClick={clearPickerFeedback} onChange={event => selectFile(event.target.files?.[0] || null)} />
        <input id="scanner-camera-input" ref={cameraInput} type="file" accept="image/*" capture="environment" className="sr-only" onClick={clearPickerFeedback} onChange={event => selectFile(event.target.files?.[0] || null)} />
        {previewUrl ? <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-gray-700 dark:bg-gray-900"><div className="aspect-[4/3] bg-slate-950"><img src={previewUrl} alt="Selected image for analysis" className="h-full w-full object-contain" /></div><div className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{file?.name}</p><p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{file ? `${Math.max(1, Math.round(file.size / 1024))} KB · ready to analyze` : ""}</p></div><Button type="button" variant="outline" onClick={clearScan} disabled={scan.isPending} className="border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"><X className="mr-2" size={15} />Clear</Button></div></div> : <div className="mt-6 grid min-h-60 place-items-center rounded-2xl border border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50 to-sky-50 p-6 text-center dark:border-indigo-900 dark:from-indigo-950/35 dark:to-sky-950/25"><div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm dark:bg-gray-800 dark:text-indigo-300"><ImagePlus size={22} /></span><p className="mt-3 font-semibold text-slate-800 dark:text-white">One clear object, one useful scan</p><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-500 dark:text-gray-300">Use your phone camera or choose a gallery image. No manual resize or compression is required.</p></div></div>}
        <div className="relative z-10 mt-5 grid touch-manipulation gap-3 scroll-mb-28 sm:grid-cols-2"><label htmlFor="scanner-camera-input" className={`flex h-11 cursor-pointer items-center justify-center rounded-md border border-indigo-200 px-4 text-sm font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-indigo-950/40 ${scan.isPending ? "pointer-events-none opacity-50" : ""}`}><Camera className="mr-2" size={17} />Use device camera</label><label htmlFor="scanner-upload-input" className={`flex h-11 cursor-pointer items-center justify-center rounded-md border border-indigo-200 px-4 text-sm font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-indigo-950/40 ${scan.isPending ? "pointer-events-none opacity-50" : ""}`}><Upload className="mr-2" size={17} />Upload photo</label></div>
        <label htmlFor="scanner-upload-input" className={`mt-2 inline-flex h-auto cursor-pointer items-center px-0 text-xs text-slate-500 underline underline-offset-4 hover:text-indigo-700 dark:text-gray-400 dark:hover:text-indigo-200 ${scan.isPending ? "pointer-events-none opacity-50" : ""}`}>Open gallery or files instead</label>
        <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-gray-200">Optional context<Input value={hint} maxLength={140} onChange={event => setHint(event.target.value)} placeholder="Example: label says BC547, or this may be a car" className="mt-2 border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-900" /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Context is unverified. The image remains the primary evidence.</span></label>
        <Button type="button" onClick={() => void analyze()} disabled={!file || scan.isPending} className="mt-5 h-11 w-full bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"><Sparkles className="mr-2" size={17} />{scan.isPending ? "Preparing and analyzing your image…" : "Analyze image"}</Button>
        {formError ? <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm leading-5 text-rose-800 dark:border-rose-900 dark:bg-rose-950/35 dark:text-rose-200"><AlertCircle className="mt-0.5 shrink-0" size={17} />{formError}</p> : null}
        <p className="mt-4 flex gap-2 text-xs leading-5 text-slate-500 dark:text-gray-400"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" size={15} />Your original stays in browser memory. One temporary analysis image is sent, then discarded; neither is written to UIT Resource Hub storage or its database.</p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-gray-700 dark:bg-gray-800 sm:p-7">{result ? <div aria-live="polite">{result.analysisSource === "fallback" ? <div className="mb-5 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><AlertCircle className="mt-0.5 shrink-0" size={17} /><span><strong>Fallback reference guide:</strong> live visual analysis was unavailable. This is contextual educational guidance, not a verified identification from your image.</span></div> : null}<div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-gray-700 sm:flex-row sm:items-start"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Step 2 · Review carefully</p><h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white">{result.title}</h2><p className="mt-2 text-sm text-slate-600 dark:text-gray-300">{result.objectType}</p></div><div className="flex flex-wrap gap-2"><Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/45 dark:text-indigo-200">{categoryLabel(result.objectCategory)}</Badge><Badge variant="outline" className={confidenceStyle(result.confidence)}>{result.confidence} confidence</Badge></div></div><p className="mt-5 text-sm leading-6 text-slate-700 dark:text-gray-200">{result.summary}</p><div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-900"><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><FileImage size={15} />Visible details</p><dl className="mt-3 divide-y divide-slate-200 dark:divide-gray-700">{result.visibleDetails.map((detail, index) => <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]" key={`${detail.label}-${index}`}><dt className="font-semibold text-slate-800 dark:text-white">{detail.label}</dt><dd className="text-sm leading-6 text-slate-600 dark:text-gray-300">{detail.value}</dd></div>)}</dl></div>{electronicsResult ? <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-900"><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><CircuitBoard size={15} />Pin guidance</p>{result.pinGuidance.length ? <dl className="mt-3 divide-y divide-slate-200 dark:divide-gray-700">{result.pinGuidance.map((pin, index) => <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]" key={`${pin.pin}-${index}`}><dt className="font-semibold text-slate-800 dark:text-white">{pin.pin}</dt><dd className="text-sm leading-6 text-slate-600 dark:text-gray-300">{pin.function}</dd></div>)}</dl> : <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">No safe pin guidance could be verified from the visible image. Use the exact manufacturer datasheet.</p>}</div> : null}<div className="mt-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400">{electronicsResult ? "Technical details" : "Reference details"}</p><p className="mt-2 text-sm leading-6 text-slate-700 dark:text-gray-200">{result.technicalOrGeneralDetails}</p></div><div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"><p className="flex gap-2 text-sm font-semibold text-amber-950 dark:text-amber-100"><Info className="mt-0.5 shrink-0" size={17} />Verify before acting</p><ul className="mt-3 grid gap-2 text-sm leading-6 text-amber-900 dark:text-amber-100">{result.verificationSteps.map(step => <li className="flex gap-2" key={step}><CheckCircle2 className="mt-1 shrink-0 text-amber-600 dark:text-amber-300" size={15} />{step}</li>)}</ul><p className="mt-3 border-t border-amber-200 pt-3 text-xs leading-5 text-amber-800 dark:border-amber-900 dark:text-amber-200">{result.safetyNote}</p></div><a href={referenceHref} target="_blank" rel="noreferrer" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"><BookOpenCheck size={17} />Search reliable references<ExternalLink size={15} /></a></div> : <div className="grid min-h-[28rem] place-items-center text-center"><div className="max-w-sm"><span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/45 dark:text-indigo-300"><CircuitBoard size={28} /></span><h2 className="mt-5 font-display text-2xl font-semibold text-slate-900 dark:text-white">Your analysis will appear here.</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">The scanner separates visible evidence from uncertainty. It gives pin guidance only for electronics when the image supports it.</p><div className="mt-6 grid gap-3 text-left"><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-900"><FileImage className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" size={17} /><p className="text-xs leading-5 text-slate-600 dark:text-gray-300">Best result: include readable labels, badges, markings, and the full object.</p></div><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-900"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" size={17} /><p className="text-xs leading-5 text-slate-600 dark:text-gray-300">For unclear images, the analyzer is designed to say “Uncertain” rather than guess.</p></div></div></div></div>}</div>
    </section>
  </div></DashboardLayout>;
}
