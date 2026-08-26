import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExternalLink, FileText } from "lucide-react";

type PdfViewerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  viewer: { url: string; fileName: string; external: boolean } | null;
};

export function PdfViewerDialog({ open, onOpenChange, viewer }: PdfViewerDialogProps) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="h-[88vh] max-w-[calc(100%-1rem)] gap-3 rounded-2xl bg-white p-4 sm:max-w-5xl sm:p-6 dark:bg-gray-900 dark:text-white"><DialogHeader className="pr-8"><DialogTitle className="line-clamp-1 text-left text-slate-900 dark:text-white">{viewer?.fileName || "PDF viewer"}</DialogTitle><DialogDescription className="text-left text-slate-600 dark:text-gray-300">Secure in-browser preview. The file remains protected by the existing access policy.</DialogDescription></DialogHeader>{viewer?.external ? <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-gray-700 dark:bg-gray-800"><div><FileText className="mx-auto text-indigo-500" size={30} /><p className="mt-3 font-semibold text-slate-900 dark:text-white">This PDF is hosted externally.</p><p className="mt-2 text-sm text-slate-600 dark:text-gray-300">The provider blocks embedded previews, so it will open in a secure new tab.</p><Button asChild className="mt-5"><a href={viewer.url} target="_blank" rel="noreferrer"><ExternalLink className="mr-2" size={16} />Open external PDF</a></Button></div></div> : <iframe title={viewer?.fileName || "PDF preview"} src={viewer?.url} className="min-h-0 flex-1 rounded-xl border border-slate-200 bg-white dark:border-gray-700 dark:bg-gray-800" />}</DialogContent></Dialog>;
}
