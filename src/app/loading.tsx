export default function Loading() {
  return (
    <main className="workspace-page min-h-screen px-5 py-16" aria-label="Loading page" aria-busy="true">
      <div className="mx-auto max-w-5xl space-y-6">
        <span className="sr-only" role="status">Loading your page</span>
        <div className="h-10 w-52 animate-pulse rounded-xl bg-slate-800 motion-reduce:animate-none" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded-lg bg-slate-800 motion-reduce:animate-none" />
        <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl border border-white/10 bg-slate-900 motion-reduce:animate-none" />)}</div>
      </div>
    </main>
  );
}
