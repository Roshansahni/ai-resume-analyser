"use client";

import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import { animate, motion, useInView, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useMotionPreference } from "./motion-preference";

function AnimatedNumber({ value, reduced }: { value: number; reduced: boolean }) {
  const container = useRef<HTMLSpanElement>(null);
  const visible = useInView(container, { once: true });
  const count = useMotionValue(value);
  const rounded = useTransform(count, (number) => Math.round(number));
  useEffect(() => {
    if (reduced) { count.set(value); return; }
    if (!visible) return;
    count.set(0);
    const controls = animate(count, value, { duration: .7, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [count, reduced, value, visible]);
  return <span ref={container} aria-label={String(value)}><motion.span aria-hidden="true">{rounded}</motion.span></span>;
}

export function ReportPreview() {
  const [tab, setTab] = useState<"overview" | "actions">("overview");
  const { reduced: reducedMotion } = useMotionPreference();
  return (
    <div className="landing-report">
      <div className="report-top"><div><p className="report-eyebrow"><span /> SAMPLE REPORT</p><h3>Resume health report</h3><p>See your resume more clearly.</p></div><span className="report-icon"><Sparkles size={18} /></span></div>
      <div className="report-tabs" role="group" aria-label="Sample report view">
        <button type="button" aria-pressed={tab === "overview"} onClick={() => setTab("overview")}>Overview</button>
        <button type="button" aria-pressed={tab === "actions"} onClick={() => setTab("actions")}>Action plan</button>
      </div>
      {tab === "overview" ? <div className="report-content">
        <div className="report-score-row"><div className="report-score"><svg viewBox="0 0 100 100" aria-hidden="true"><circle className="report-ring-track" cx="50" cy="50" r="42" /><motion.circle className="report-ring-value" cx="50" cy="50" r="42" initial={reducedMotion ? false : { pathLength: 0 }} animate={reducedMotion ? { pathLength: 0.84 } : undefined} whileInView={{ pathLength: 0.84 }} viewport={{ once: true }} transition={{ duration: reducedMotion ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }} /></svg><div><strong><AnimatedNumber value={84} reduced={reducedMotion} /></strong><span>/ 100</span></div></div><div className="report-score-copy"><span>OVERALL HEALTH</span><h4>A strong foundation.</h4><p>A few thoughtful edits can make your experience clearer.</p></div></div>
        <div className="report-bars">{[{ label: "Resume structure", value: 92 }, { label: "Skills coverage", value: 86 }].map((bar) => <div key={bar.label}><div><span>{bar.label}</span><strong>{bar.value}%</strong></div><div className="report-bar-track" role="progressbar" aria-label={bar.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={bar.value}><motion.div style={{ transformOrigin: "left" }} initial={reducedMotion ? false : { scaleX: 0 }} animate={reducedMotion ? { scaleX: bar.value / 100 } : undefined} whileInView={{ scaleX: bar.value / 100 }} viewport={{ once: true }} transition={{ duration: reducedMotion ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }} /></div></div>)}</div>
        <div className="report-stats"><div><span>ATS SCORE</span><strong><AnimatedNumber value={82} reduced={reducedMotion} /><small>/100</small></strong></div><div><span>JOB MATCH</span><strong><AnimatedNumber value={74} reduced={reducedMotion} /><small>%</small></strong></div></div>
      </div> : <div className="report-actions"><p>EXAMPLE NEXT STEPS</p><div><Check size={16} /> Add measurable outcomes to project bullets.</div><div><Check size={16} /> Review role-specific keywords in your skills.</div><div><Check size={16} /> Keep your experience clear and easy to scan.</div><span>Suggestions are illustrative <ArrowUpRight size={14} /></span></div>}
    </div>
  );
}
