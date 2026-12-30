import Link from "next/link";
import { ArrowLeft, Check, FileText, LockKeyhole, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";

import { ResumeUploadForm } from "@/components/resumes/resume-upload-form";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { createClient } from "@/lib/supabase/server";
import "./upload.css";

export default async function UploadPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fupload");
  }

  return (
    <main className="workspace-page upload-page min-h-screen bg-slate-950 text-slate-100">
      <WorkspaceHeader active="upload" />
      <div className="upload-shell">
        <Link href="/dashboard" className="upload-back"><ArrowLeft className="size-4" aria-hidden="true" /> Back to dashboard</Link>
        <header className="upload-heading">
          <div>
            <p className="upload-eyebrow"><span aria-hidden="true" /> YOUR PRIVATE WORKSPACE</p>
            <h1>Every great next step<br /><em>starts here.</em></h1>
            <p className="upload-intro">Add your resume to get a clearer view of your strengths and discover opportunities to improve.</p>
          </div>
          <div className="upload-heading-badge"><LockKeyhole size={16} aria-hidden="true" /><span>PRIVATE BY DESIGN<small>Your workspace, your data</small></span></div>
        </header>

        <div className="upload-content">
          <ResumeUploadForm />
          <aside className="upload-sidebar" aria-label="Upload guidance">
            <section className="upload-guide">
              <div className="upload-guide-top"><span className="upload-guide-icon"><FileText size={20} aria-hidden="true" /></span><span className="upload-guide-number">01</span></div>
              <p className="upload-card-label">A LITTLE PREPARATION</p>
              <h2>Before you upload</h2>
              <p>For the clearest analysis, use a text-based resume with recognizable section headings.</p>
              <ul className="upload-checklist">
                <li><Check size={16} aria-hidden="true" /> PDF or DOCX, up to 5 MB</li>
                <li><Check size={16} aria-hidden="true" /> Up to five pages for PDF files</li>
                <li><Check size={16} aria-hidden="true" /> Text-based documents work best</li>
              </ul>
            </section>
            <section className="upload-guide upload-privacy">
              <div className="upload-guide-top"><span className="upload-guide-icon"><ShieldCheck size={20} aria-hidden="true" /></span><span className="upload-guide-number">02</span></div>
              <p className="upload-card-label">YOUR DATA MATTERS</p>
              <h2>Designed for privacy</h2>
              <p>Your original file is discarded after processing. Extracted text and results remain private to your account.</p>
              <div className="upload-guide-footer"><Sparkles size={15} aria-hidden="true" /> Ready for your next step <ScanLine size={17} aria-hidden="true" /></div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
