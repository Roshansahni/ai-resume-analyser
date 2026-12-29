import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Braces, Check, CircleHelp, FileSearch, Layers3, LockKeyhole, ScanSearch, ShieldCheck, Sparkles, Target, UploadCloud, WandSparkles } from "lucide-react";

import { Card3D } from "./card-3d";
import { HeroVisual } from "./hero-visual";
import { LandingNav } from "./landing-nav";
import { ReportPreview } from "./report-preview";
import { Reveal } from "./reveal";
import { LandingMotionRoot } from "./motion-preference";

const steps = [
  { number: "01", icon: UploadCloud, title: "Upload your resume", description: "Add a PDF or DOCX file. We extract the text and get it ready for analysis.", tag: "YOUR STARTING POINT" },
  { number: "02", icon: ScanSearch, title: "Understand the details", description: "Review structured scores and compare your resume with a job description to spot important skills and gaps.", tag: "A CLEARER PICTURE" },
  { number: "03", icon: WandSparkles, title: "Make your next move", description: "Turn practical suggestions and optional AI feedback into a stronger, more focused resume.", tag: "YOUR NEXT CHAPTER" },
];

const features = [
  { icon: BarChart3, title: "ATS-style compatibility", description: "Understand structure, keywords, skills, projects, and contact completeness with transparent category scores." },
  { icon: Target, title: "Job match insights", description: "Compare your resume with a target role to see matched skills and potential gaps." },
  { icon: Sparkles, title: "Structured AI feedback", description: "Explore grounded suggestions for clearer, more effective resume writing." },
  { icon: Layers3, title: "Simple document upload", description: "Bring your resume in PDF or DOCX format for a consistent analysis flow." },
  { icon: ShieldCheck, title: "Secure accounts", description: "Your workspace is protected by authenticated, user-scoped access." },
  { icon: LockKeyhole, title: "Private processing", description: "Extracted text and reports are account-scoped. New uploaded originals are discarded after processing; verification may use OpenAI." },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="landing-label"><span />{children}</p>;
}

export function LandingPage() {
  return <LandingMotionRoot>
    <a href="#main-content" className="landing-skip">Skip to content</a>
    <LandingNav />
    <main id="main-content">
      <section className="landing-hero">
        <div className="landing-hero-grid" aria-hidden="true" />
        <div className="landing-container landing-hero-layout">
          <div className="landing-hero-copy">
            <Reveal><div className="landing-hero-badge"><span><Sparkles size={13} /></span> AI-POWERED RESUME INTELLIGENCE <ArrowUpRight size={14} /></div></Reveal>
            <Reveal delay={0.08}><h1>Make your next<br /><em>move matter.</em></h1></Reveal>
            <Reveal delay={0.14}><p className="landing-hero-description">Your experience has a story. Make sure it comes through. Understand your ATS compatibility, match real job requirements, and improve your resume with confidence.</p></Reveal>
            <Reveal delay={0.2}><div className="landing-hero-actions"><Link href="/signup" className="landing-button">Analyze my resume <ArrowUpRight size={17} /></Link><a href="#how-it-works" className="landing-button-secondary">See how it works <ArrowDown size={16} /></a></div></Reveal>
            <Reveal delay={0.25}><div className="landing-trust"><span><Check /> PDF &amp; DOCX</span><span><Check /> Structured AI feedback</span><span><Check /> Secure accounts</span></div></Reveal>
          </div>
          <div className="landing-hero-art"><HeroVisual /><div className="landing-art-caption"><span>DESIGNED FOR YOUR NEXT OPPORTUNITY</span><span>✳ &nbsp; RESUME INTELLIGENCE</span></div></div>
        </div>
        <div className="landing-container landing-hero-bottom"><span>THE SPACE BETWEEN GOOD &amp; READY</span><span>SCROLL TO EXPLORE <ArrowDown size={13} /></span></div>
      </section>

      <section className="landing-intro"><div className="landing-container landing-intro-layout"><Reveal><SectionLabel>A LITTLE MORE CLARITY</SectionLabel></Reveal><Reveal><p>Not just another score. <span>A more thoughtful way to see where you are — and where you can go next.</span></p></Reveal><span className="landing-intro-star" aria-hidden="true">✳</span></div></section>

      <section className="landing-section landing-how" id="how-it-works"><div className="landing-container">
        <div className="landing-section-heading"><Reveal><SectionLabel>THE PROCESS</SectionLabel><h2>Three steps.<br /><em>One clear direction.</em></h2></Reveal><Reveal><p>From first upload to final polish, understand the details that can help your resume tell a better story.</p></Reveal></div>
        <div className="landing-steps">{steps.map((step, index) => { const Icon = step.icon; return <Reveal key={step.number} delay={index * 0.08}><Card3D className="landing-step-card"><div className="landing-step-top"><span className="landing-step-icon"><Icon size={22} strokeWidth={1.5} /></span><span className="landing-step-number">{step.number}</span></div><p className="landing-step-tag">{step.tag}</p><h3>{step.title}</h3><p>{step.description}</p><div className="landing-card-foot"><span>STEP {step.number}</span><ArrowUpRight size={16} /></div></Card3D></Reveal>; })}</div>
      </div></section>

      <section className="landing-section landing-preview-section"><div className="landing-container landing-preview-layout"><Reveal className="landing-preview-copy"><SectionLabel>A CLOSER LOOK</SectionLabel><h2>Insights you can<br /><em>actually use.</em></h2><p>Understand what is working, what might need attention, and how your resume lines up with the roles you want.</p><div className="landing-preview-points"><div><span><Check size={15} /></span><p><b>Understand the full picture</b><small>See category scores alongside practical context.</small></p></div><div><span><Check size={15} /></span><p><b>Know what to improve next</b><small>Turn observations into meaningful edits.</small></p></div></div><Link href="/signup" className="landing-text-link">Explore your resume <ArrowRight size={16} /></Link></Reveal><Reveal className="landing-preview-frame"><div className="landing-preview-orbit" aria-hidden="true" /><ReportPreview /><div className="landing-preview-note"><span>✳</span> A little clarity goes a long way.</div></Reveal></div></section>

      <section className="landing-section landing-features" id="features"><div className="landing-container"><div className="landing-section-heading"><Reveal><SectionLabel>BUILT FOR THE DETAILS</SectionLabel><h2>Better tools.<br /><em>Better perspective.</em></h2></Reveal><Reveal><p>A considered set of tools to help you understand your resume and approach your next application with confidence.</p></Reveal></div><div className="landing-feature-grid">{features.map((feature, index) => { const Icon = feature.icon; return <Reveal key={feature.title} delay={(index % 3) * 0.06}><Card3D className="landing-feature-card"><div className="landing-feature-top"><span><Icon size={20} strokeWidth={1.6} /></span><ArrowUpRight size={16} /></div><h3>{feature.title}</h3><p>{feature.description}</p></Card3D></Reveal>; })}</div></div></section>

      <section className="landing-section landing-privacy" id="privacy"><div className="landing-container landing-privacy-layout"><Reveal><SectionLabel>THOUGHTFULLY PROTECTED</SectionLabel><h2>Your story is yours.<br /><em>Keep it that way.</em></h2></Reveal><Reveal><div className="landing-privacy-card"><span className="landing-privacy-icon"><LockKeyhole size={22} /></span><p>Authenticated access and database security policies protect your extracted text and reports. New uploaded originals are discarded after processing.</p><Link href="/faq" className="landing-text-link">Explore privacy &amp; FAQs <ArrowRight size={16} /></Link></div></Reveal></div></section>

      <section className="landing-section landing-proof"><div className="landing-container"><Reveal><div className="landing-proof-card"><div><SectionLabel>MADE FOR REAL AMBITION</SectionLabel><h2>Every application starts<br /><em>with a person.</em></h2></div><div><span className="landing-proof-icon"><CircleHelp size={20} /></span><p>Whether you are finding your first role or preparing for your next chapter, a clearer resume is a meaningful place to start.</p><small>COMMUNITY STORIES · PLACEHOLDER</small></div></div></Reveal></div></section>

      <section className="landing-section landing-cta-section"><div className="landing-container"><Reveal><div className="landing-cta"><div className="landing-cta-grid" aria-hidden="true" /><SectionLabel>READY WHEN YOU ARE</SectionLabel><h2>Make your experience<br /><em>work for you.</em></h2><p>Start with your resume. Leave with a clearer idea of what comes next.</p><Link href="/signup" className="landing-button">Get started <ArrowUpRight size={17} /></Link><span className="landing-cta-caption">YOUR NEXT CHAPTER STARTS HERE &nbsp; ✳</span></div></Reveal></div></section>
    </main>
    <footer className="landing-footer"><div className="landing-container"><div className="landing-footer-top"><div><Link href="/" className="landing-brand"><span className="landing-brand-mark"><FileSearch size={19} aria-hidden="true" /></span><span>AI Resume <b>Analyser</b></span></Link><p>A little more clarity for wherever you are headed.</p></div><div className="landing-footer-links"><div><span>EXPLORE</span><a href="#how-it-works">How it works</a><a href="#features">Features</a><a href="#privacy">Privacy</a></div><div><span>COMPANY</span><Link href="/about">About</Link><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link></div><div><span>YOUR ACCOUNT</span><Link href="/login">Log in</Link><Link href="/signup">Get started</Link></div></div></div><div className="landing-footer-bottom"><span>© {new Date().getFullYear()} AI Resume Analyser. Built for academic and professional use.</span><span>BUILT WITH CARE <Braces size={14} /> &nbsp; FOR WHAT&apos;S NEXT</span></div></div></footer>
  </LandingMotionRoot>;
}
