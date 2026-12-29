"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { useMotionPreference } from "./motion-preference";

const Hero3DScene = dynamic(() => import("./hero-3d-scene"), { ssr: false });
const sceneQuery = "(min-width: 768px)";

function subscribeToScenePreference(onChange: () => void) {
  const query = window.matchMedia(sceneQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function sceneEnabled() {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return window.matchMedia(sceneQuery).matches && (navigator.hardwareConcurrency || 4) > 2 && (memory === undefined || memory > 2);
}

/** The illustration is decorative; the surrounding hero contains the actual content. */
export function HeroVisual() {
  const showScene = useSyncExternalStore(subscribeToScenePreference, sceneEnabled, () => false);
  const { reduced } = useMotionPreference();

  return (
    <div aria-hidden="true" className="relative mx-auto aspect-[1.13/1] w-full max-w-[580px] overflow-hidden rounded-[2rem] border border-white/[0.08] bg-[#07111e] shadow-[0_40px_100px_-45px_rgba(0,0,0,.95)]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(25,145,160,.25),transparent_57%),linear-gradient(140deg,#0b1d2a_0%,#07111e_58%,#091722_100%)]" />
      <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(123,213,220,.09)_1px,transparent_1px),linear-gradient(90deg,rgba(123,213,220,.09)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black_15%,transparent_76%)]" />
      <div className="absolute left-[15%] top-[17%] h-[67%] w-[58%] -rotate-[8deg] rounded-2xl border border-cyan-100/10 bg-cyan-100/[0.035] shadow-2xl" />
      <div className="absolute left-[25%] top-[16%] h-[68%] w-[53%] rotate-[7deg] rounded-2xl border border-cyan-100/20 bg-[#102d38]/80 p-[7%] shadow-[0_28px_65px_rgba(0,0,0,.45)] backdrop-blur-xl">
        <div className="mb-[13%] flex items-center gap-[7%]"><span className="h-8 w-8 rounded-full bg-cyan-200/30" /><span className="h-2 w-1/2 rounded-full bg-cyan-100/40" /></div>
        <div className="mb-[8%] h-1.5 w-2/3 rounded-full bg-cyan-100/25" />
        <div className="mb-[8%] h-1.5 w-full rounded-full bg-cyan-100/15" />
        <div className="mb-[13%] h-1.5 w-4/5 rounded-full bg-cyan-100/15" />
        <div className="mb-[8%] h-1.5 w-1/2 rounded-full bg-cyan-300/40" />
        <div className="mb-[8%] h-1.5 w-full rounded-full bg-cyan-100/15" />
        <div className="h-1.5 w-3/4 rounded-full bg-cyan-100/15" />
      </div>
      <div className="absolute bottom-[18%] right-[9%] rounded-xl border border-cyan-200/20 bg-[#0c2531]/90 px-4 py-3 shadow-xl backdrop-blur-md">
        <div className="mb-2 h-1.5 w-16 rounded-full bg-cyan-200/30" />
        <div className="h-2 w-24 rounded-full bg-cyan-400/60" />
      </div>
      {showScene && !reduced ? <Hero3DScene /> : null}
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] border border-white/[0.04]" />
    </div>
  );
}
