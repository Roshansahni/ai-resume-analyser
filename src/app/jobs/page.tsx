import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, Building2, CheckCircle2, CircleAlert, Plus, Trash2 } from "lucide-react";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { createClient } from "@/lib/supabase/server";

import { createJobDescription, deleteJobDescription } from "./actions";

function messageFor(error?: string, status?: string) {
  const errors: Record<string, string> = {
    "description-required": "Paste a job description before saving.",
    "description-too-long": "Keep the job description under 20,000 characters.",
    "field-too-long": "Keep the job title and company name under 120 characters.",
    "job-required": "Choose a valid job description first.",
    "save-failed": "The job description could not be saved. Please try again.",
    "delete-failed": "The job description could not be deleted. Please try again.",
  };

  const successes: Record<string, string> = {
    saved: "Job description saved successfully.",
    deleted: "Job description deleted successfully.",
  };

  return error
    ? { type: "error" as const, text: errors[error] ?? "The request could not be completed." }
    : status
      ? { type: "success" as const, text: successes[status] ?? "Changes saved successfully." }
      : null;
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; status?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/jobs");

  const { data: jobsData } = await supabase
    .from("job_descriptions")
    .select("id, title, company, description, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const jobs = jobsData ?? [];
  const feedback = messageFor(params.error, params.status);

  return (
    <main className="workspace-page min-h-screen bg-slate-950 text-white">
      <WorkspaceHeader active="jobs" />
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-cyan-300 transition hover:text-cyan-100"><ArrowLeft className="size-4" aria-hidden="true" /> Back to dashboard</Link>
        <header className="mb-10 mt-8 flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Your private workspace / Target roles</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Job descriptions</h1>
            <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">Save the roles you are interested in and compare them with your resume.</p>
          </div>
          <Button asChild variant="outline"><Link href="/analysis">Go to analysis <ArrowUpRight aria-hidden="true" /></Link></Button>
        </header>

        {feedback ? (
          <Alert
            aria-live="polite"
            className={`mb-6 ${feedback.type === "error" ? "border-red-500/40 bg-red-500/10 text-red-100" : "border-emerald-500/40 bg-emerald-500/10 text-emerald-100"}`}
          >
            {feedback.type === "error" ? <CircleAlert className="text-red-300" /> : <CheckCircle2 className="text-emerald-300" />}
            <AlertTitle>{feedback.type === "error" ? "Unable to update jobs" : "Job list updated"}</AlertTitle>
            <AlertDescription>{feedback.text}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="border-slate-800 bg-slate-900">
          <CardHeader><span className="mb-2 grid size-11 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><Plus className="size-5" aria-hidden="true" /></span><CardTitle>Add a job description</CardTitle><p className="text-sm leading-6 text-slate-400">Paste a role below to use it in a resume comparison.</p></CardHeader>
          <CardContent>
            <form action={createJobDescription} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="job-title">Job title <span className="text-slate-500">(optional)</span></label>
                  <Input className="bg-slate-950 text-white" id="job-title" maxLength={120} name="title" placeholder="Job title" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-slate-200" htmlFor="company">Company <span className="text-slate-500">(optional)</span></label>
                  <Input className="bg-slate-950 text-white" id="company" maxLength={120} name="company" placeholder="Company" />
                </div>
              </div>
              <label className="block text-sm text-slate-200" htmlFor="job-description">Job description</label>
              <Textarea
                className="min-h-48 bg-slate-950 text-white"
                id="job-description"
                maxLength={20000}
                name="description"
                placeholder="Paste the complete job description here..."
                required
              />
              <Button className="bg-cyan-400 text-slate-950 hover:bg-cyan-300" type="submit">
                <Plus /> Save job description
              </Button>
            </form>
          </CardContent>
        </Card>

        <section aria-labelledby="saved-jobs-title" className="space-y-4">
          <div className="flex items-end justify-between gap-3"><div><h2 id="saved-jobs-title" className="text-lg font-semibold">Saved roles</h2><p className="mt-1 text-sm text-slate-400">{jobs.length} {jobs.length === 1 ? "role" : "roles"} saved</p></div></div>
          {jobs.map((job) => (
            <Card className="border-slate-800 bg-slate-900" key={job.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle>{job.title || "Untitled role"}</CardTitle>
                  <p className="mt-1 flex items-center gap-2 text-sm text-slate-400">
                    <Building2 className="size-4" /> {job.company || "Company not specified"}
                  </p>
                </div>
                <form action={deleteJobDescription}>
                  <input name="jobId" type="hidden" value={job.id} />
                  <Button aria-label={`Delete ${job.title || "job description"}`} size="icon" type="submit" variant="destructive">
                    <Trash2 />
                  </Button>
                </form>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-3 whitespace-pre-wrap text-sm text-slate-300">
                  {job.description}
                </p>
              </CardContent>
            </Card>
          ))}

          {jobs.length === 0 ? (
            <Card className="border-slate-800 bg-slate-900">
              <CardContent className="flex flex-col items-center py-14 text-center text-slate-400">
                <span className="mb-4 grid size-12 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><BriefcaseBusiness className="size-5" aria-hidden="true" /></span>
                <h3 className="font-semibold text-white">No saved roles yet</h3>
                <p className="mt-2 max-w-sm text-sm leading-6">Add a job description to start comparing it with your resume.</p>
              </CardContent>
            </Card>
          ) : null}
        </section>
        </div>
      </div>
    </main>
  );
}
