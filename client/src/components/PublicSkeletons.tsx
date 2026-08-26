function Shimmer({ className }: { className: string }) { return <div className={`skeleton-shimmer ${className}`} aria-hidden="true" />; }

export function ResourceCardSkeleton() {
  return <article className="premium-card rounded-2xl p-6"><div className="flex items-start justify-between"><Shimmer className="h-10 w-10 rounded-xl" /><Shimmer className="h-5 w-16 rounded-full" /></div><div className="mt-6 space-y-3"><Shimmer className="h-3 w-20 rounded" /><Shimmer className="h-6 w-11/12 rounded" /><Shimmer className="h-4 w-4/5 rounded" /></div><div className="mt-6 flex gap-2"><Shimmer className="h-6 w-16 rounded-md" /><Shimmer className="h-6 w-20 rounded-md" /></div><div className="mt-5 border-t border-slate-200/55 pt-5"><Shimmer className="h-4 w-full rounded" /></div></article>;
}

export function ResourceDetailSkeleton() {
  return <div className="site-shell min-h-screen"><header className="min-h-16 border-b" /><main className="container py-10 lg:py-16"><div className="mx-auto max-w-3xl"><Shimmer className="h-3 w-36 rounded" /><Shimmer className="mt-4 h-12 w-4/5 rounded" /><Shimmer className="mt-5 h-5 w-full rounded" /><Shimmer className="mt-2 h-5 w-3/4 rounded" /><div className="glass-surface mt-8 grid gap-4 rounded-2xl p-6 sm:grid-cols-2">{Array.from({ length: 4 }, (_, index) => <Shimmer key={index} className="h-14 rounded-xl" />)}</div><div className="mt-8 flex gap-3"><Shimmer className="h-12 w-44 rounded-xl" /><Shimmer className="h-12 w-28 rounded-xl" /></div></div></main></div>;
}
