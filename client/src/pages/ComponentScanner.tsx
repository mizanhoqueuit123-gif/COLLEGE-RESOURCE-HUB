import DashboardLayout from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePageMeta } from "@/hooks/usePageMeta";
import { trpc } from "@/lib/trpc";
import {
  AlertCircle,
  BookOpenCheck,
  Camera,
  CheckCircle2,
  CircuitBoard,
  ExternalLink,
  FileImage,
  ImagePlus,
  Info,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
const MAX_ANALYSIS_DATA_URL_CHARS = 5_800_000;
const INITIAL_MAX_ANALYSIS_DIMENSION = 2200;
const MIN_ANALYSIS_DIMENSION = 720;

function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read. Please choose another photo."));
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("The image could not be read. Please choose another photo."));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error("The image could not be prepared. Please choose another photo."));
    image.onload = () => resolve(image);
    image.src = dataUrl;
  });
}

/** Creates a one-request, browser-memory-only JPEG representation; neither the original nor derivative is persisted. */
async function prepareImageForAnalysis(file: File) {
  const source = await readDataUrl(file);
  const image = await loadImage(source);
  const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
  let scale = Math.min(1, INITIAL_MAX_ANALYSIS_DIMENSION / Math.max(1, longestSide));
  let latest = source;

  for (let pass = 0; pass < 5; pass += 1) {
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare this image for analysis.");
    context.fillStyle = "#ffffff";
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
  throw new Error("The image could not be prepared for a single analysis request. Please try a clear, close-up photo of the component marking.");
}

function confidenceStyle(confidence: "high" | "medium" | "low") {
  if (confidence === "high") return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200";
  if (confidence === "medium") return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/45 dark:text-amber-200";
  return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/45 dark:text-rose-200";
}

/** Authenticated scanner workspace. Originals remain local; a transient analysis representation is sent once and then released. */
export default function ComponentScanner() {
  usePageMeta({ title: "AI Component Scanner | UIT Resource Hub", description: "Identify visible electronic-component markings and review cautious pin and datasheet guidance.", noIndex: true });
  const uploadInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scan = trpc.componentScanner.analyze.useMutation({
    onError: error => {
      const message = error.message || "The component analyzer could not complete the scan.";
      setFormError(message);
      toast.error(message);
    },
  });

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => () => {
    cameraRequestRef.current += 1;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  const attachStreamToPreview = (video = videoRef.current) => {
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) video.srcObject = stream;
    void video.play().catch(() => setCameraError("The camera opened, but its preview could not start. Please try again."));
  };

  useEffect(() => {
    if (cameraOpen) attachStreamToPreview();
  }, [cameraOpen]);

  const stopCamera = () => {
    cameraRequestRef.current += 1;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
    setCameraStarting(false);
    setCameraReady(false);
  };

  const startCamera = async () => {
    setFormError(null);
    setCameraError(null);
    setCameraReady(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera access is not supported by this browser. Use the native camera picker or upload a photo instead.");
      return;
    }
    stopCamera();
    const requestId = cameraRequestRef.current + 1;
    cameraRequestRef.current = requestId;
    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (cameraRequestRef.current !== requestId) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (cameraRequestRef.current === requestId) attachStreamToPreview();
      });
    } catch (error) {
      if (cameraRequestRef.current !== requestId) return;
      const name = error instanceof DOMException ? error.name : "";
      const message = name === "NotAllowedError" || name === "SecurityError"
        ? "Camera permission was denied. Allow camera access in your browser settings, then try again."
        : name === "NotFoundError"
          ? "No camera was found on this device. Use the native camera picker or upload a photo instead."
          : name === "NotReadableError"
            ? "Your camera is currently in use by another app. Close it there, then try again."
            : "The device camera could not be opened. Please try again or use the photo picker.";
      setCameraError(message);
    } finally {
      if (cameraRequestRef.current === requestId) setCameraStarting(false);
    }
  };

  const releaseSelectedImage = () => {
    setFile(null);
    if (uploadInput.current) uploadInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  };

  const selectFile = (nextFile: File | null) => {
    setFormError(null);
    scan.reset();
    if (!nextFile) return;
    if (!supportedTypes.includes(nextFile.type)) {
      const message = "Use a JPG, PNG, or WebP photo of the component.";
      setFormError(message);
      toast.error(message);
      return;
    }
    stopCamera();
    setFile(nextFile);
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth < 1 || video.videoHeight < 1) {
      setCameraError("The camera is still preparing. Wait a moment, then capture the photo.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Your browser could not capture this camera frame. Use the native camera picker instead.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!blob) {
        setCameraError("The camera frame could not be captured. Please try again.");
        return;
      }
      selectFile(new File([blob], "component-camera-capture.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.94);
  };

  const analyze = async () => {
    if (!file) {
      const message = "Choose or capture a component photo before starting a scan.";
      setFormError(message);
      toast.error(message);
      return;
    }
    setFormError(null);
    try {
      const imageDataUrl = await prepareImageForAnalysis(file);
      await scan.mutateAsync({ imageDataUrl, hint: hint.trim() || undefined });
      releaseSelectedImage();
    } catch (error) {
      const message = error instanceof Error ? error.message : "The component analyzer could not complete the scan.";
      setFormError(message);
      toast.error(message);
    }
  };

  const clearScan = () => {
    stopCamera();
    releaseSelectedImage();
    setHint("");
    setFormError(null);
    scan.reset();
  };

  const result = scan.data;
  const datasheetHref = result ? `https://www.google.com/search?q=${encodeURIComponent(`${result.datasheetSearchTerm} datasheet`)}` : "#";

  return <DashboardLayout><div className="mx-auto max-w-6xl pb-10">
    <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 px-6 py-10 text-white shadow-xl shadow-indigo-950/20 sm:px-10 sm:py-14">
      <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full border border-cyan-200/15" />
      <div className="absolute bottom-8 right-12 hidden h-16 w-40 border border-dashed border-cyan-200/30 lg:block" />
      <div className="relative max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-cyan-100"><ScanSearch size={14} />AI visual analysis</p>
        <h1 className="mt-5 font-display text-4xl font-semibold tracking-[-.04em] text-white sm:text-5xl">Component & Transistor Scanner</h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">Capture or upload a high-resolution photo of a transistor, IC, sensor, or electronic component. The original stays on your device while a temporary analysis representation is sent once for the scan.</p>
        <div className="mt-6 flex flex-wrap gap-2">{["Camera-ready", "High-resolution friendly", "No platform storage", "Datasheet verification"].map(item => <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50" key={item}>{item}</span>)}</div>
      </div>
    </section>

    <section className="mt-7 grid gap-6 xl:grid-cols-[.94fr_1.06fr]">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-gray-700 dark:bg-gray-800 sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Step 1 · Capture clearly</p><h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white">Upload the component photo.</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-gray-300">Focus on the manufacturer marking and orient pins toward the camera. Any high-resolution JPG, PNG, or WebP photo is accepted directly.</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/45 dark:text-indigo-300"><Camera size={21} /></span></div>
        <input ref={uploadInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => selectFile(event.target.files?.[0] || null)} />
        <input ref={cameraInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={event => selectFile(event.target.files?.[0] || null)} />
        {cameraOpen ? <div className="mt-6 overflow-hidden rounded-2xl border border-indigo-200 bg-slate-950 shadow-inner dark:border-indigo-800"><div className="relative aspect-[4/3] bg-slate-950"><video ref={node => { videoRef.current = node; if (node && streamRef.current) attachStreamToPreview(node); }} autoPlay playsInline muted onLoadedMetadata={() => setCameraReady(true)} className="h-full w-full object-contain" aria-label="Live device camera preview" /><span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-rose-500/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-white shadow-sm"><span className="h-1.5 w-1.5 rounded-full bg-white" />Live camera</span></div><div className="flex flex-col gap-3 border-t border-white/10 bg-slate-900 p-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs leading-5 text-slate-300">{cameraReady ? "Position the printed marking clearly, then capture a single frame." : "Starting the local camera preview…"}</p><div className="flex gap-2"><Button type="button" variant="outline" onClick={stopCamera} className="border-slate-600 bg-transparent text-slate-100 hover:bg-slate-800 hover:text-white"><X className="mr-1.5" size={15} />Close</Button><Button type="button" onClick={captureCameraFrame} disabled={!cameraReady} className="bg-indigo-500 text-white hover:bg-indigo-400 disabled:opacity-55"><Camera className="mr-1.5" size={15} />Capture</Button></div></div></div> : previewUrl ? <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-gray-700 dark:bg-gray-900"><div className="aspect-[4/3] bg-slate-950"><img src={previewUrl} alt="Selected electronic component for analysis" className="h-full w-full object-contain" /></div><div className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{file?.name}</p><p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{file ? `${Math.max(1, Math.round(file.size / 1024))} KB · ready to analyze` : ""}</p></div><Button type="button" variant="outline" onClick={clearScan} disabled={scan.isPending} className="border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"><X className="mr-2" size={15} />Clear</Button></div></div> : <div className="mt-6 grid min-h-60 place-items-center rounded-2xl border border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50 to-sky-50 p-6 text-center dark:border-indigo-900 dark:from-indigo-950/35 dark:to-sky-950/25"><div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm dark:bg-gray-800 dark:text-indigo-300"><ImagePlus size={22} /></span><p className="mt-3 font-semibold text-slate-800 dark:text-white">One component, one sharp photo</p><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-500 dark:text-gray-300">Use any high-resolution JPG, PNG, or WebP close-up. No manual resize or compression is required.</p></div></div>}
        <div className="mt-5 grid gap-3 sm:grid-cols-2"><Button type="button" variant="outline" onClick={cameraOpen ? stopCamera : () => void startCamera()} disabled={scan.isPending || cameraStarting} className="h-11 border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-indigo-950/40"><Camera className="mr-2" size={17} />{cameraStarting ? "Opening camera…" : cameraOpen ? "Close device camera" : "Use device camera"}</Button><Button type="button" variant="outline" onClick={() => uploadInput.current?.click()} disabled={scan.isPending || cameraStarting} className="h-11 border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-200 dark:hover:bg-indigo-950/40"><Upload className="mr-2" size={17} />Upload photo</Button></div>
        {cameraError ? <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/35 dark:text-amber-100"><p className="flex gap-2 leading-5"><AlertCircle className="mt-0.5 shrink-0" size={16} />{cameraError}</p><Button type="button" variant="link" onClick={() => cameraInput.current?.click()} className="mt-1 h-auto px-0 text-amber-800 underline underline-offset-4 hover:text-amber-950 dark:text-amber-200 dark:hover:text-white">Use native camera/photo picker instead</Button></div> : null}
        <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-gray-200">Optional context<Input value={hint} maxLength={140} onChange={event => setHint(event.target.value)} placeholder="Example: marking looks like BC547" className="mt-2 border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-900" /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">A hint is treated as unverified; the photo remains the primary evidence.</span></label>
        <Button type="button" onClick={() => void analyze()} disabled={!file || scan.isPending} className="mt-5 h-11 w-full bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"><Sparkles className="mr-2" size={17} />{scan.isPending ? "Preparing and analyzing your photo…" : "Analyze component"}</Button>
        {formError ? <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm leading-5 text-rose-800 dark:border-rose-900 dark:bg-rose-950/35 dark:text-rose-200"><AlertCircle className="mt-0.5 shrink-0" size={17} />{formError}</p> : null}
        <p className="mt-4 flex gap-2 text-xs leading-5 text-slate-500 dark:text-gray-400"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" size={15} />The original photo stays in browser memory. A temporary analysis image is sent once, then discarded; neither is written to UIT Resource Hub storage or its database.</p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md dark:border-gray-700 dark:bg-gray-800 sm:p-7">
        {result ? <div aria-live="polite"><div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-gray-700 sm:flex-row sm:items-start"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Step 2 · Review carefully</p><h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-white">{result.partNumber}</h2><p className="mt-2 text-sm text-slate-600 dark:text-gray-300">{result.componentType}</p></div><Badge variant="outline" className={confidenceStyle(result.confidence)}>{result.confidence} confidence</Badge></div><p className="mt-5 text-sm leading-6 text-slate-700 dark:text-gray-200">{result.description}</p><div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-900"><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400"><CircuitBoard size={15} />Pin configuration</p><dl className="mt-3 divide-y divide-slate-200 dark:divide-gray-700">{result.pinConfiguration.map((pin, index) => <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]" key={`${pin.pin}-${index}`}><dt className="font-semibold text-slate-800 dark:text-white">{pin.pin}</dt><dd className="text-sm leading-6 text-slate-600 dark:text-gray-300">{pin.function}</dd></div>)}</dl></div><div className="mt-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500 dark:text-gray-400">Working principle</p><p className="mt-2 text-sm leading-6 text-slate-700 dark:text-gray-200">{result.workingPrinciple}</p></div><div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"><p className="flex gap-2 text-sm font-semibold text-amber-950 dark:text-amber-100"><Info className="mt-0.5 shrink-0" size={17} />Verification before use</p><ul className="mt-3 grid gap-2 text-sm leading-6 text-amber-900 dark:text-amber-100">{result.verificationSteps.map(step => <li className="flex gap-2" key={step}><CheckCircle2 className="mt-1 shrink-0 text-amber-600 dark:text-amber-300" size={15} />{step}</li>)}</ul><p className="mt-3 border-t border-amber-200 pt-3 text-xs leading-5 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{result.safetyNote}</p></div><a href={datasheetHref} target="_blank" rel="noreferrer" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"><BookOpenCheck size={17} />Search manufacturer datasheet<ExternalLink size={15} /></a></div> : <div className="grid min-h-[28rem] place-items-center text-center"><div className="max-w-sm"><span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/45 dark:text-indigo-300"><CircuitBoard size={28} /></span><h2 className="mt-5 font-display text-2xl font-semibold text-slate-900 dark:text-white">Your scan result will appear here.</h2><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">The result separates visible evidence from uncertain details. Always verify markings, package orientation, and pinouts against the manufacturer datasheet before wiring a circuit.</p><div className="mt-6 grid gap-3 text-left"><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-900"><FileImage className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" size={17} /><p className="text-xs leading-5 text-slate-600 dark:text-gray-300">Best result: show the printed marking and every package pin.</p></div><div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-gray-700 dark:bg-gray-900"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" size={17} /><p className="text-xs leading-5 text-slate-600 dark:text-gray-300">For unclear photos, the analyzer is designed to say “Uncertain” rather than guess.</p></div></div></div></div>}
      </div>
    </section>
  </div></DashboardLayout>;
}
