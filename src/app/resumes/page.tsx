import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CircleAlert, Download, FileText, FolderOpen, ShieldCheck, Trash2, Upload } from "lucide-react";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { createClient } from "@/lib/supabase/server";
import { hasStoredOriginal } from "@/lib/resume/storage";

import { deleteResume, downloadResume } from "./actions";

function messageFor(error?: string, status?: string) {
  const errors: Record<string, string> = {
    "resume-required": "Choose a valid resume first.",
    "resume-not-found": "That resume is no longer available.",
    "download-failed": "A secure download link could not be created. Please try again.",
    "delete-failed": "The resume record could not be deleted. Please try again.",
    "original-not-retained": "The original file was discarded after processing and cannot be downloaded.",
  };

  const successes: Record<string, string> = {
    deleted: "Resume deleted successfully.",
    "deleted-with-warning": "The resume record was deleted, but its private file could not be cleaned up automatically.",
  };

  return error
    ? { type: "error" as const, text: errors[error] ?? "The request could not be completed." }
    : status
      ? { type: "success" as const, text: successes[status] ?? "Changes saved successfully." }
      : null;
}

export default async function ResumesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; status?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/resumes");

  const { data: resumesData } = await supabase
    .from("resumes")
    .select("id, file_name, file_type, file_size_bytes, processing_status, created_at, file_url")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const resumes = resumesData ?? [];
  const feedback = messageFor(params.error, params.status);

  return (
    <main className="workspace-page min-h-screen bg-slate-950 text-white">
      <WorkspaceHeader active="resumes" />
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-cyan-300 transition hover:text-cyan-100"><ArrowLeft className="size-4" aria-hidden="true" /> Back to dashboard</Link>
        <header className="mb-10 mt-8 flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Your private workspace / Resume library</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Your resumes</h1>
            <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">Keep your resume history in one place and return to an analysis whenever you need it.</p>
          </div>
          <Button asChild className="bg-cyan-400 text-slate-950 hover:bg-cyan-300">
            <Link href="/upload"><Upload aria-hidden="true" /> Upload resume</Link>
          </Button>
        </header>

        {feedback ? (
          <Alert
            aria-live="polite"
            className={`mb-6 ${feedback.type === "error" ? "border-red-500/40 bg-red-500/10 text-red-100" : "border-emerald-500/40 bg-emerald-500/10 text-emerald-100"}`}
          >
            {feedback.type === "error" ? <CircleAlert className="text-red-300" /> : <CheckCircle2 className="text-emerald-300" />}
            <AlertTitle>{feedback.type === "error" ? "Unable to update resume" : "Resume library updated"}</AlertTitle>
            <AlertDescription>{feedback.text}</AlertDescription>
          </Alert>
        ) : null}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Your documents</h2><p className="mt-1 text-sm text-slate-400">{resumes.length} {resumes.length === 1 ? "resume" : "resumes"} in your library</p></div><span className="inline-flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="size-4 text-cyan-300" aria-hidden="true" /> Private to your account</span></div>
        <div className="space-y-4">
          {resumes.map((resume) => (
            <Card className="border-slate-800 bg-slate-900" key={resume.id}>
              <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10"><FileText className="size-5 text-cyan-300" aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <CardTitle className="break-all text-base">{resume.file_name}</CardTitle>
                    <p className="mt-1 text-sm text-slate-400">
                      {new Date(resume.created_at).toLocaleDateString("en-IN")} ·{" "}
                      {(resume.file_size_bytes / 1024 / 1024).toFixed(2)} MB ·{" "}
                      {resume.processing_status}
                    </p>
                    {!hasStoredOriginal(resume.file_url) ? <p className="mt-1 text-xs text-slate-400">Original file discarded after processing</p> : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {hasStoredOriginal(resume.file_url) ? <form action={downloadResume}>
                    <input name="resumeId" type="hidden" value={resume.id} />
                    <Button aria-label={`Download ${resume.file_name}`} size="icon" type="submit" variant="outline">
                      <Download />
                    </Button>
                  </form> : null}
                  <form action={deleteResume}>
                    <input name="resumeId" type="hidden" value={resume.id} />
                    <Button aria-label={`Delete ${resume.file_name}`} size="icon" type="submit" variant="destructive">
                      <Trash2 />
                    </Button>
                  </form>
                  <Button asChild>
                    <Link href={`/analysis?resume=${resume.id}`}>Analyse <ArrowUpRight aria-hidden="true" /></Link>
                  </Button>
                </div>
              </CardHeader>
            </Card>
          ))}

          {resumes.length === 0 ? (
            <Card className="border-slate-800 bg-slate-900">
              <CardContent className="flex flex-col items-center py-14 text-center text-slate-400">
                <span className="mb-4 grid size-12 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><FolderOpen className="size-5" aria-hidden="true" /></span>
                <h3 className="font-semibold text-white">Your library is ready</h3>
                <p className="mt-2 max-w-sm text-sm leading-6">Upload a resume to begin building your analysis history.</p>
                <Button asChild className="mt-5 bg-cyan-400 text-slate-950 hover:bg-cyan-300"><Link href="/upload"><Upload aria-hidden="true" /> Upload resume</Link></Button>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </main>
  );
}
