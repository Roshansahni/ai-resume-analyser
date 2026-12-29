import Link from "next/link";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  FileText,
  Sparkles,
} from "lucide-react";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { isEligibleResume } from "@/lib/resume/eligibility";
import { DownloadReport } from "@/components/analysis/download-report";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";

import {
  generateAiFeedback,
  toggleImprovement,
} from "./actions";
import { AnalysisControls } from "./analysis-controls";
import "./analysis.css";

function toStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function errorMessage(code?: string) {
  const messages: Record<string, string> = {
    "missing-text": "This resume has no extracted text. Upload a readable file in a supported format.",
    "not-resume": "This document could not be identified as a resume. Please upload a resume with relevant sections.",
    "analysis-failed": "The analysis could not be saved. Please try again.",
    "matching-data": "Choose a resume with extracted text and a saved job description.",
    "match-failed": "The job match could not be saved. Please try again.",
    "ai-not-configured": "AI feedback is not configured for this environment. Ask the project owner to add the required server-side API key.",
    "ai-failed": "AI feedback could not be generated. Check your API key, billing, and network connection.",
  };

  return code ? messages[code] : undefined;
}

export default async function AnalysisPage({
  searchParams,
}: {
  searchParams: Promise<{
    resume?: string;
    job?: string;
    analysis?: string;
    match?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/analysis");
  }

  const [resumesResult, jobsResult] = await Promise.all([
    supabase
      .from("resumes")
      .select("id, file_name")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("job_descriptions")
      .select("id, title, company")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const resumes = resumesResult.data ?? [];
  const jobs = jobsResult.data ?? [];
  const selectedResume =
    resumes.find((resume) => resume.id === params.resume) ?? resumes[0];
  const selectedJob = jobs.find((job) => job.id === params.job) ?? jobs[0];
  const resumeId = selectedResume?.id ?? "";
  const jobId = selectedJob?.id;
  const { data: selectedText } = resumeId
    ? await supabase.from("resumes").select("raw_text, parsed_data").eq("id", resumeId).eq("user_id", user.id).maybeSingle()
    : { data: null };
  const validResume = params.error !== "not-resume" && Boolean(selectedText?.raw_text && isEligibleResume(selectedText.raw_text, selectedText.parsed_data));

  const [
    selectedAnalysisResult,
    latestAnalysisResult,
    selectedMatchResult,
    latestMatchResult,
    historyResult,
    improvementsResult,
  ] =
    await Promise.all([
      validResume && resumeId && params.analysis
        ? supabase
            .from("analyses")
            .select("*")
            .eq("id", params.analysis)
            .eq("resume_id", resumeId)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      validResume && resumeId
        ? supabase
            .from("analyses")
            .select("*")
            .eq("resume_id", resumeId)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      validResume && resumeId && jobId && params.match
        ? supabase
            .from("job_matches")
            .select("*")
            .eq("id", params.match)
            .eq("resume_id", resumeId)
            .eq("job_description_id", jobId)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      validResume && resumeId && jobId
        ? supabase
            .from("job_matches")
            .select("*")
            .eq("resume_id", resumeId)
            .eq("job_description_id", jobId)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      validResume && resumeId
        ? supabase
            .from("analyses")
            .select("id, ats_score, created_at")
            .eq("resume_id", resumeId)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(8)
        : Promise.resolve({ data: [] }),
      validResume && resumeId
        ? supabase
            .from("improvements")
            .select("id, section, improved_text, status, created_at")
            .eq("resume_id", resumeId)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(12)
        : Promise.resolve({ data: [] }),
    ]);

  // Invalid or stale URL parameters must not leave the user with a blank page.
  // Fall back to the current resume/job's latest saved report instead.
  const analysis = selectedAnalysisResult.data ?? latestAnalysisResult.data;
  const match = selectedMatchResult.data ?? latestMatchResult.data;
  const history = historyResult.data ?? [];
  const improvements = improvementsResult.data ?? [];
  const strengths = toStringArray(analysis?.strengths);
  const weaknesses = toStringArray(analysis?.weaknesses);
  const suggestions = toStringArray(analysis?.suggestions);
  const matchedSkills = toStringArray(match?.matched_skills);
  const missingSkills = toStringArray(match?.missing_skills);
  const partialSkills = toStringArray(match?.partial_skills);
  const recommendations = toStringArray(match?.recommendations);
  const analysisJson =
    analysis?.analysis_json &&
    typeof analysis.analysis_json === "object" &&
    !Array.isArray(analysis.analysis_json)
      ? analysis.analysis_json
      : {};
  const aiFeedback =
    typeof analysisJson.ai_feedback === "string"
      ? analysisJson.ai_feedback
      : null;
  const parsedData = selectedText?.parsed_data && typeof selectedText.parsed_data === "object" && !Array.isArray(selectedText.parsed_data) ? selectedText.parsed_data as Record<string, unknown> : {};
  const gate = parsedData.document_gate && typeof parsedData.document_gate === "object" && !Array.isArray(parsedData.document_gate) ? parsedData.document_gate as Record<string, unknown> : {};
  const documentSignals = toStringArray(gate.signals);
  const atsWarnings = toStringArray(analysisJson.atsWarnings);
  const weakBullets: { original: string; suggestion: string }[] = Array.isArray(analysisJson.weakBullets) ? analysisJson.weakBullets.filter((item: unknown): item is { original: string; suggestion: string } => Boolean(item && typeof item === "object" && "original" in item && typeof item.original === "string" && "suggestion" in item && typeof item.suggestion === "string")) : [];
  const alert = errorMessage(params.error) ?? (resumeId && !validResume ? errorMessage("not-resume") : undefined);

  return (
    <main className="workspace-page analysis-page min-h-screen">
      <WorkspaceHeader active="analysis" />
      <div className="analysis-container mx-auto max-w-6xl">
        <header className="analysis-header">
          <Link href="/dashboard" className="analysis-back">
            <ArrowLeft className="size-4" aria-hidden="true" /> Dashboard
          </Link>
          <div className="analysis-header-links">
            <Button asChild variant="outline" className="analysis-header-link">
              <Link href="/resumes"><FileText aria-hidden="true" /> Resumes</Link>
            </Button>
            <Button asChild variant="outline" className="analysis-header-link">
              <Link href="/jobs"><BriefcaseBusiness aria-hidden="true" /> Jobs</Link>
            </Button>
          </div>
        </header>

        <section className="analysis-hero" aria-labelledby="analysis-title">
          <div className="analysis-hero-copy">
            <p className="analysis-eyebrow"><span /> YOUR ANALYSIS WORKSPACE</p>
            <h1 id="analysis-title">Resume <em>analysis.</em></h1>
            <p>Understand where your resume stands, compare it with a role, and find your next thoughtful improvement.</p>
          </div>
          <div className="analysis-context">
            <span className="analysis-context-icon"><Sparkles size={19} aria-hidden="true" /></span>
            <div><span className="analysis-context-label">{selectedResume ? "SELECTED RESUME" : "YOUR NEXT STEP"}</span><strong>{selectedResume?.file_name ?? "Add your first resume"}</strong><small>{selectedResume ? "Your insights are private to your account." : "Upload a document to start your report."}</small></div>
          </div>
        </section>

        {alert ? (
          <div role="alert" className="mb-6 flex gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-100">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-red-300" />
            <p>{alert}</p>
          </div>
        ) : null}

        {resumes.length === 0 ? (
          <Card className="border-white/10 bg-slate-900/80">
            <CardContent className="py-14 text-center">
              <FileText className="mx-auto size-10 text-cyan-300" />
              <h2 className="mt-4 text-xl font-semibold">Upload a resume first</h2>
              <p className="mx-auto mt-2 max-w-md text-slate-400">Your resume must have extracted text before ATS scoring and job matching can begin.</p>
              <Button asChild className="mt-6 bg-cyan-400 text-slate-950 hover:bg-cyan-300"><Link href="/upload">Upload resume</Link></Button>
            </CardContent>
          </Card>
        ) : (
          <div className="analysis-content space-y-6">
            <div className="analysis-section-heading"><div><p className="analysis-eyebrow">START HERE</p><h2>Your analysis tools</h2></div><p>Select a resume and explore your results.</p></div>
            <div className="analysis-control-cards"><AnalysisControls
                hasAnalysis={Boolean(analysis)}
                jobId={jobId}
                jobs={jobs}
                resumeId={resumeId}
                resumes={resumes}
              /></div>

            {validResume && (documentSignals.length > 0 || gate.user_confirmed === true) ? <Card className="border-cyan-300/20 bg-slate-900/80"><CardHeader><CardTitle>{gate.user_confirmed === true ? "Document accepted after confirmation" : "Why we think this is a resume"}</CardTitle><CardDescription className="text-slate-300">{gate.user_confirmed === true ? "You chose to continue with an uncertain document. Results may be less accurate." : "Signals detected before analysis."}</CardDescription></CardHeader><CardContent><ul className="grid gap-2 text-sm text-slate-200 sm:grid-cols-2">{documentSignals.map((signal) => <li key={signal} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-cyan-300" />{signal}</li>)}</ul></CardContent></Card> : null}

            {analysis ? (
              <>
                <div className="analysis-report-heading"><div><p className="analysis-eyebrow">A CLOSER LOOK</p><h2>Your resume report</h2><p>Practical insight into the details that matter.</p></div><DownloadReport report={{ filename: selectedResume?.file_name ?? "resume", overall: analysis.ats_score, categoryScores: [{ label: "Keywords", value: analysis.keyword_score }, { label: "Skills", value: analysis.skill_score }, { label: "Experience", value: analysis.experience_score }, { label: "Education", value: analysis.education_score }, { label: "Formatting", value: analysis.formatting_score }, { label: "Projects", value: analysis.project_score }], strengths, weaknesses, suggestions, atsWarnings, matchScore: match?.match_score, matchedSkills, missingSkills }} /></div>
                <section className="analysis-summary-grid grid gap-5 lg:grid-cols-[0.8fr_1.2fr]" aria-label="Resume score and history">
                  <Card className="analysis-score-card border-cyan-300/30 bg-slate-900/80">
                    <CardHeader><p className="text-sm text-slate-400">Overall ATS score</p><CardTitle className="text-5xl text-cyan-300">{analysis.ats_score}/100</CardTitle><CardDescription className="text-slate-400">Generated {formatDate(analysis.created_at)}</CardDescription></CardHeader>
                    <CardContent className="grid grid-cols-1 gap-3 text-sm text-slate-300 sm:grid-cols-2">{[["Keywords", analysis.keyword_score], ["Skills", analysis.skill_score], ["Experience", analysis.experience_score], ["Education", analysis.education_score], ["Formatting", analysis.formatting_score], ["Projects", analysis.project_score]].map(([label, value]) => <div key={String(label)}><div className="mb-1 flex justify-between gap-3"><span>{label}</span><span>{value}/100</span></div><progress className="h-2 w-full accent-cyan-300" aria-label={`${label} score`} value={Number(value) || 0} max={100} /></div>)}</CardContent>
                  </Card>
                  <Card className="border-white/10 bg-slate-900/80">
                    <CardHeader><CardTitle>Analysis history</CardTitle><CardDescription className="text-slate-400">Select an earlier ATS report for this resume.</CardDescription></CardHeader>
                    <CardContent>
                      {history.length === 0 ? <p className="text-sm text-slate-400">No saved analyses yet.</p> : <div className="space-y-2">{history.map((entry) => <Link key={entry.id} href={`/analysis?resume=${resumeId}&analysis=${entry.id}`} className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition ${entry.id === analysis.id ? "border-cyan-300/50 bg-cyan-300/10" : "border-white/10 hover:bg-white/5"}`}><span className="flex items-center gap-2 text-slate-300"><Clock3 className="size-4 text-cyan-300" /> {formatDate(entry.created_at)}</span><strong className="text-cyan-200">{entry.ats_score}/100</strong></Link>)}</div>}
                    </CardContent>
                  </Card>
                </section>

                {atsWarnings.length || weakBullets.length ? <section className="grid gap-5 lg:grid-cols-2"><Card className="border-amber-300/20 bg-slate-900/80"><CardHeader><CardTitle>ATS warnings</CardTitle><CardDescription className="text-slate-300">Review these checks before applying.</CardDescription></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-slate-200">{atsWarnings.map((item) => <p key={item}>• {item}</p>)}</CardContent></Card><Card className="border-white/10 bg-slate-900/80"><CardHeader><CardTitle>Bullet improvements</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-slate-200">{weakBullets.length ? weakBullets.map((item) => <div key={item.original} className="rounded-lg border border-white/10 p-3"><p>“{item.original}”</p><p className="mt-2 text-cyan-100">{item.suggestion}</p></div>) : <p className="text-slate-400">No weak bullet phrasing was detected.</p>}</CardContent></Card></section> : null}

                <section className="grid gap-5 lg:grid-cols-3">
                  <Card className="border-white/10 bg-slate-900/80"><CardHeader><CardTitle>Strengths</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-emerald-100">{strengths.length ? strengths.map((item) => <p key={item}><CheckCircle2 className="mr-2 inline size-4 text-emerald-300" />{item}</p>) : <p className="text-slate-400">No strengths were generated.</p>}</CardContent></Card>
                  <Card className="border-white/10 bg-slate-900/80"><CardHeader><CardTitle>Areas to improve</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-amber-100">{weaknesses.length ? weaknesses.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-400">No concerns were generated.</p>}</CardContent></Card>
                  <Card className="border-white/10 bg-slate-900/80"><CardHeader><CardTitle>Suggestions</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-slate-300">{suggestions.length ? suggestions.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-400">No suggestions were generated.</p>}</CardContent></Card>
                </section>

                <section className="grid gap-5 lg:grid-cols-2">
                  <Card className="border-white/10 bg-slate-900/80">
                    <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="size-5 text-cyan-300" /> Improvement tracker</CardTitle><CardDescription className="text-slate-400">Mark suggestions complete as you update your resume.</CardDescription></CardHeader>
                    <CardContent className="space-y-3">
                      {improvements.length ? improvements.map((improvement) => {
                        const complete = improvement.status === "completed";
                        return <div key={improvement.id} className="flex gap-3 rounded-lg border border-white/10 p-3"><CheckCircle2 className={`mt-0.5 size-5 shrink-0 ${complete ? "text-emerald-300" : "text-slate-600"}`} /><div className="min-w-0 flex-1"><Badge variant="outline" className="border-cyan-300/20 text-cyan-200">{improvement.section}</Badge><p className={`mt-2 text-sm ${complete ? "text-slate-500 line-through" : "text-slate-200"}`}>{improvement.improved_text}</p></div><form action={toggleImprovement}><input name="improvementId" type="hidden" value={improvement.id} /><input name="resumeId" type="hidden" value={resumeId} /><input name="status" type="hidden" value={complete ? "pending" : "completed"} /><Button size="sm" type="submit" variant="outline" className="border-white/15 bg-transparent text-white hover:bg-white/10 hover:text-white">{complete ? "Reopen" : "Complete"}</Button></form></div>;
                      }) : <p className="text-sm text-slate-400">Run an ATS analysis to create an improvement checklist.</p>}
                    </CardContent>
                  </Card>
                  <Card className="border-cyan-300/20 bg-slate-900/80">
                    <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="size-5 text-cyan-300" /> Optional AI feedback</CardTitle><CardDescription className="text-slate-400">Generate coaching from your selected resume and optional job description.</CardDescription></CardHeader>
                    <CardContent>
                      {aiFeedback ? <div className="whitespace-pre-wrap text-sm leading-7 text-slate-200">{aiFeedback}</div> : <><p className="text-sm leading-6 text-slate-400">Only continue if you consent to sending the selected resume text and optional job description to OpenAI for feedback.</p><form action={generateAiFeedback} className="mt-4"><input name="resumeId" type="hidden" value={resumeId} /><input name="analysisId" type="hidden" value={analysis.id} />{jobId ? <input name="jobId" type="hidden" value={jobId} /> : null}<Button className="bg-cyan-400 text-slate-950 hover:bg-cyan-300" type="submit"><Sparkles /> Generate AI feedback</Button></form></>}
                    </CardContent>
                  </Card>
                </section>
              </>
            ) : validResume ? <Card className="analysis-empty-report"><CardContent><span className="analysis-empty-icon"><Sparkles size={21} aria-hidden="true" /></span><div><h2>Your report will appear here</h2><p>Choose a resume above and select Analyse resume to see your score and practical suggestions.</p></div></CardContent></Card> : null}

            {match ? (
              <section className="grid gap-5 lg:grid-cols-2">
                <Card className="border-cyan-300/30 bg-slate-900/80"><CardHeader><p className="text-sm text-slate-400">Job-match score</p><CardTitle className="text-5xl text-cyan-300">{match.match_score}%</CardTitle></CardHeader><CardContent className="space-y-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Matched skills</p><div className="flex flex-wrap gap-2">{matchedSkills.length ? matchedSkills.map((skill) => <Badge key={skill} className="bg-emerald-400/15 text-emerald-200">{skill}</Badge>) : <span className="text-sm text-slate-400">None detected</span>}</div></div><div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Missing skills</p><div className="flex flex-wrap gap-2">{missingSkills.length ? missingSkills.map((skill) => <Badge key={skill} className="bg-red-400/15 text-red-200">{skill}</Badge>) : <span className="text-sm text-slate-400">None detected</span>}</div></div>{partialSkills.length ? <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Partial matches</p><div className="flex flex-wrap gap-2">{partialSkills.map((skill) => <Badge key={skill} className="bg-amber-400/15 text-amber-200">{skill}</Badge>)}</div></div> : null}</CardContent></Card>
                <Card className="border-white/10 bg-slate-900/80"><CardHeader><CardTitle>Match recommendations</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-slate-300">{recommendations.length ? recommendations.map((item) => <p key={item}>• {item}</p>) : <p className="text-slate-400">No recommendations were generated.</p>}</CardContent></Card>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}
