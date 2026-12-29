import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight, ArrowUpRight, BarChart3, BriefcaseBusiness, CalendarDays,
  Check, FileText, FolderOpen, LockKeyhole, Sparkles, Target, TrendingUp,
  UploadCloud, type LucideIcon,
} from "lucide-react";

import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { createClient } from "@/lib/supabase/server";
import "./dashboard.css";

function formatDate(dateValue: string) {
  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  }).format(date);
}

function ScoreCard({ title, value, description, icon: Icon, href }: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  href: string;
}) {
  return (
    <Link href={href} className="dashboard-stat">
      <div className="dashboard-stat-top"><span className="dashboard-stat-icon"><Icon size={19} aria-hidden="true" /></span><ArrowUpRight className="dashboard-stat-arrow" size={16} aria-hidden="true" /></div>
      <p className="dashboard-stat-label">{title}</p>
      <p className="dashboard-stat-value">{value}</p>
      <p className="dashboard-stat-description">{description}</p>
    </Link>
  );
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [resumesResult, analysesResult, jobMatchesResult, latestAnalysisResult, latestJobMatchResult, recentResumesResult] = await Promise.all([
    supabase.from("resumes").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("analyses").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("job_matches").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("analyses").select("ats_score, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("job_matches").select("match_score, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("resumes").select("id, file_name, file_type, processing_status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
  ]);

  const profileName = user.user_metadata.full_name;
  const fullName = (typeof profileName === "string" ? profileName.trim() : "") || user.email?.split("@")[0] || "there";
  const resumeCount = resumesResult.count ?? 0;
  const analysisCount = analysesResult.count ?? 0;
  const jobMatchCount = jobMatchesResult.count ?? 0;
  const latestAtsScore = latestAnalysisResult.data?.ats_score;
  const latestJobMatchScore = latestJobMatchResult.data?.match_score;
  const recentResumes = recentResumesResult.data ?? [];
  const hasLoadError = Boolean(resumesResult.error || analysesResult.error || jobMatchesResult.error || latestAnalysisResult.error || latestJobMatchResult.error || recentResumesResult.error);

  return (
    <main className="workspace-page dashboard-page">
      <WorkspaceHeader active="dashboard" />
      <div className="dashboard-container">
        <section className="dashboard-hero" aria-labelledby="dashboard-title">
          <div className="dashboard-hero-glow" aria-hidden="true" />
          <div className="dashboard-hero-copy">
            <p className="dashboard-eyebrow"><span /> YOUR PRIVATE WORKSPACE</p>
            <h1 id="dashboard-title">Welcome back, <em>{fullName}.</em></h1>
            <p>Make your next move with a clearer view of your resume, your strengths, and the opportunities ahead.</p>
            <div className="dashboard-hero-actions">
              <Link href="/upload" className="dashboard-primary"><UploadCloud size={17} aria-hidden="true" /> Upload a resume <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href="/analysis" className="dashboard-secondary">View your analysis <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="dashboard-hero-meta"><span><LockKeyhole size={13} aria-hidden="true" /> Your workspace is private</span><span><CalendarDays size={13} aria-hidden="true" /> Member since {formatDate(user.created_at)}</span></div>
          </div>
          <div className="dashboard-hero-art" aria-hidden="true">
            <div className="dashboard-art-orbit dashboard-art-orbit-one" />
            <div className="dashboard-art-orbit dashboard-art-orbit-two" />
            <div className="dashboard-art-card dashboard-art-card-back" />
            <div className="dashboard-art-card dashboard-art-card-front"><div className="dashboard-art-head"><span /><i /><i /></div><div className="dashboard-art-lines"><i /><i /><i /><i /><i /></div><div className="dashboard-art-tag"><Check size={12} /> READY FOR WHAT’S NEXT</div></div>
            <div className="dashboard-art-chip"><Sparkles size={16} /> YOUR NEXT CHAPTER</div>
          </div>
        </section>

        {hasLoadError ? <p className="dashboard-notice" role="status">Some workspace information could not be loaded. Refresh the page to try again.</p> : null}

        <section className="dashboard-overview" aria-labelledby="overview-heading">
          <div className="dashboard-section-heading"><div><p className="dashboard-eyebrow"><span /> AT A GLANCE</p><h2 id="overview-heading">Your workspace overview.</h2></div><p>A little clarity for wherever you’re headed.</p></div>
          <div className="dashboard-stats">
            <ScoreCard title="Uploaded resumes" value={resumesResult.error ? "—" : String(resumeCount)} description="Documents in your workspace" icon={FolderOpen} href="/resumes" />
            <ScoreCard title="Completed analyses" value={analysesResult.error ? "—" : String(analysisCount)} description="Saved ATS-style reports" icon={BarChart3} href="/analysis" />
            <ScoreCard title="Latest ATS score" value={latestAtsScore == null ? "—" : `${latestAtsScore}/100`} description={latestAnalysisResult.error ? "Score unavailable" : latestAtsScore == null ? "Analyse a resume to begin" : "Most recent resume analysis"} icon={TrendingUp} href="/analysis" />
            <ScoreCard title="Latest job match" value={latestJobMatchScore == null ? "—" : `${latestJobMatchScore}%`} description={jobMatchesResult.error ? "Match details unavailable" : jobMatchCount === 0 ? "Compare your resume to a role" : `${jobMatchCount} saved job match${jobMatchCount === 1 ? "" : "es"}`} icon={Target} href="/analysis" />
          </div>
        </section>

        <section className="dashboard-content-grid" aria-label="Recent resumes and next steps">
          <div className="dashboard-panel dashboard-resumes">
            <div className="dashboard-panel-heading"><div><p className="dashboard-eyebrow"><span /> YOUR DOCUMENTS</p><h2>Recent resumes.</h2><p>Your latest uploads, all in one place.</p></div><Link href="/resumes" className="dashboard-text-link">View all <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
            {recentResumesResult.error ? <div className="dashboard-empty"><p>We couldn’t load your resumes right now. Refresh to try again.</p></div> : recentResumes.length === 0 ? (
              <div className="dashboard-empty"><span><FolderOpen size={22} aria-hidden="true" /></span><h3>Your first step starts here.</h3><p>Upload your resume to start building a clearer picture of your experience.</p><Link href="/upload" className="dashboard-text-link">Upload your resume <ArrowRight size={15} aria-hidden="true" /></Link></div>
            ) : (
              <ul className="dashboard-resume-list">{recentResumes.map((resume) => <li key={resume.id}><Link href={`/analysis?resume=${encodeURIComponent(resume.id)}`} className="dashboard-resume-row"><span className="dashboard-file-icon"><FileText size={19} aria-hidden="true" /></span><span className="dashboard-file-info"><strong>{resume.file_name}</strong><small>Uploaded {formatDate(resume.created_at)}</small></span><span className="dashboard-status">{resume.processing_status}</span><ArrowUpRight className="dashboard-row-arrow" size={16} aria-hidden="true" /><span className="sr-only">Open analysis for {resume.file_name}</span></Link></li>)}</ul>
            )}
          </div>

          <div className="dashboard-panel dashboard-journey">
            <span className="dashboard-journey-icon"><Sparkles size={21} aria-hidden="true" /></span>
            <p className="dashboard-eyebrow"><span /> A CLEARER PATH FORWARD</p>
            <h2>Your analysis journey.</h2>
            <p className="dashboard-journey-intro">Turn your experience into a resume that tells your story with confidence.</p>
            <ol className="dashboard-steps">
              <li><span>01</span><div><strong>Upload your resume</strong><p>Start with a PDF or DOCX document.</p></div></li>
              <li><span>02</span><div><strong>Understand your strengths</strong><p>Explore scores and practical feedback.</p></div></li>
              <li><span>03</span><div><strong>Prepare for the role</strong><p>Compare your resume with a job description.</p></div></li>
            </ol>
            <Link href="/jobs" className="dashboard-journey-link"><BriefcaseBusiness size={16} aria-hidden="true" /> Explore job matching <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </section>
      </div>
    </main>
  );
}
