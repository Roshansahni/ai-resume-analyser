import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";

export default function AnalysisLoading() {
  return (
    <main className="workspace-page min-h-screen" aria-label="Loading analysis" aria-busy="true">
      <WorkspaceHeader active="analysis" />
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-12">
        <span className="sr-only" role="status">Loading your analysis</span>
        <Skeleton className="h-5 w-24 bg-slate-800" />
        <Skeleton className="h-10 w-64 max-w-full bg-slate-800" />
        <Skeleton className="h-5 w-full max-w-xl bg-slate-800" />
        <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-40 bg-slate-900" /><Skeleton className="h-40 bg-slate-900" /></div>
        <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]"><Skeleton className="h-64 bg-slate-900" /><Skeleton className="h-64 bg-slate-900" /></div>
      </div>
    </main>
  );
}
