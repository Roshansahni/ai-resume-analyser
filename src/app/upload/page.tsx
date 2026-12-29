import Link from "next/link";
import { ArrowLeft, Check, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";

import { ResumeUploadForm } from "@/components/resumes/resume-upload-form";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { createClient } from "@/lib/supabase/server";

export default async function UploadPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fupload");
  }

  return (
    <main className="workspace-page min-h-screen bg-slate-950 text-slate-100">
      <WorkspaceHeader active="upload" />
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-cyan-300 transition hover:text-cyan-100"><ArrowLeft className="size-4" aria-hidden="true" /> Back to dashboard</Link>
        <div className="mb-10 mt-8 border-b border-white/10 pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Your private workspace / Upload resume</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Add a resume for analysis</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">Start with your resume. We extract and check the text so you can explore your strengths and prepare for your next opportunity.</p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ResumeUploadForm />
          <aside className="space-y-5" aria-label="Upload guidance">
            <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-6 shadow-xl">
              <span className="grid size-11 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><FileText className="size-5" aria-hidden="true" /></span>
              <h2 className="mt-5 text-lg font-semibold text-white">Before you upload</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">For the clearest analysis, use a text-based resume with recognizable section headings.</p>
              <ul className="mt-5 space-y-3 text-sm text-slate-300">
                <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-cyan-300" aria-hidden="true" /> PDF or DOCX, up to 5 MB</li>
                <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-cyan-300" aria-hidden="true" /> Up to five pages for PDF files</li>
                <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-cyan-300" aria-hidden="true" /> Text-based documents work best</li>
              </ul>
            </section>
            <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-6 shadow-xl">
              <span className="grid size-11 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><ShieldCheck className="size-5" aria-hidden="true" /></span>
              <h2 className="mt-5 text-lg font-semibold text-white">Designed for privacy</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">Your original file is discarded after processing. Extracted text and results remain private to your account.</p>
              <p className="mt-4 flex items-center gap-2 text-xs text-cyan-300"><Sparkles className="size-4" aria-hidden="true" /> Ready for your next step</p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
