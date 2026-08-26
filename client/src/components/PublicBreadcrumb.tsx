import { ChevronRight, Home } from "lucide-react";
import { Link } from "wouter";

export type BreadcrumbItem = { label: string; href?: string };

export function PublicBreadcrumb({ items, dark = false }: { items: BreadcrumbItem[]; dark?: boolean }) {
  const visibleItems = items.filter(item => item.label);
  return <nav aria-label="Breadcrumb" className={`flex min-w-0 items-center gap-1.5 text-sm ${dark ? "text-blue-100" : "text-slate-600"}`}><Home size={15} className="shrink-0" aria-hidden="true" />{visibleItems.map((item, index) => <span className="flex min-w-0 items-center gap-1.5" key={`${item.label}-${index}`}><ChevronRight size={14} className={dark ? "text-blue-300" : "text-slate-400"} aria-hidden="true" />{item.href ? <Link href={item.href} className={`truncate font-semibold ${dark ? "hover:text-white" : "hover:text-indigo-700"}`}>{item.label}</Link> : <span aria-current="page" className={`truncate font-medium ${dark ? "text-blue-100" : "text-slate-500"}`}>{item.label}</span>}</span>)}</nav>;
}
