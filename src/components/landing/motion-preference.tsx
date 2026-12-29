"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

type MotionMode = "full" | "reduced";
const STORAGE_KEY = "resume-analyser-motion";
const CHANGE_EVENT = "resume-analyser-motion-change";
const osQuery = "(prefers-reduced-motion: reduce)";
let sessionOverride: MotionMode | null = null;

function readMode(): MotionMode {
  if (sessionOverride) return sessionOverride;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "full" || saved === "reduced") return saved;
  } catch { /* A blocked storage API should not prevent the page from working. */ }
  return window.matchMedia(osQuery).matches ? "reduced" : "full";
}

function subscribe(callback: () => void) {
  const media = window.matchMedia(osQuery);
  media.addEventListener("change", callback);
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function useMotionPreference() {
  const mode = useSyncExternalStore(subscribe, readMode, () => "reduced" as const);
  function setMode(next: MotionMode) {
    sessionOverride = next;
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* The preference still works for this page. */ }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return { mode, reduced: mode === "reduced", setMode };
}

/** Keep cursor attraction decorative: links remain ordinary keyboard-accessible links. */
export function LandingMotionRoot({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const { reduced, mode } = useMotionPreference();
  useEffect(() => {
    const element = root.current;
    if (!element || reduced || !window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    let current: HTMLElement | null = null;
    const reset = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      current?.style.removeProperty("--button-x");
      current?.style.removeProperty("--button-y");
      current = null;
    };
    const move = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>(".landing-button") : null;
      if (!target) { if (current) reset(); return; }
      if (current && current !== target) reset();
      current = target;
      const bounds = target.getBoundingClientRect();
      const x = Math.max(-5, Math.min(5, (event.clientX - (bounds.left + bounds.width / 2)) * .06));
      const y = Math.max(-5, Math.min(5, (event.clientY - (bounds.top + bounds.height / 2)) * .08));
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        target.style.setProperty("--button-x", `${x}px`);
        target.style.setProperty("--button-y", `${y}px`);
        frame = 0;
      });
    };
    element.addEventListener("pointermove", move, { passive: true });
    element.addEventListener("pointerleave", reset);
    return () => { element.removeEventListener("pointermove", move); element.removeEventListener("pointerleave", reset); reset(); };
  }, [reduced]);

  useEffect(() => {
    const section = root.current?.querySelector<HTMLElement>("#how-it-works");
    const cards = Array.from(section?.querySelectorAll<HTMLElement>(".landing-step-card") ?? []);
    if (!section || !cards.length || reduced) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = section.getBoundingClientRect();
      const inView = bounds.bottom > 0 && bounds.top < window.innerHeight;
      const progress = Math.max(0, Math.min(.999, (window.innerHeight * .65 - bounds.top) / (bounds.height + window.innerHeight * .3)));
      const active = Math.floor(progress * cards.length);
      cards.forEach((card, index) => { card.dataset.active = String(inView && index === active); });
    };
    const queue = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    update();
    return () => { window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); if (frame) window.cancelAnimationFrame(frame); cards.forEach((card) => { delete card.dataset.active; }); };
  }, [reduced]);

  return <div ref={root} className="landing-site" data-motion={mode}>{children}</div>;
}
