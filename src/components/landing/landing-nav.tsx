"use client";

import Link from "next/link";
import { ArrowUpRight, FileSearch, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMotionPreference } from "./motion-preference";
import { ThemeToggle } from "@/components/theme-toggle";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#privacy", label: "Privacy" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
];

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const { mode, setMode } = useMotionPreference();
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0})`;
      if (nav.current) nav.current.dataset.scrolled = String(window.scrollY > 32);
    };
    const queue = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    update();
    return () => { window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); if (frame) window.cancelAnimationFrame(frame); };
  }, []);
  return (
    <header ref={nav} className="landing-nav-wrap">
      <div className="landing-scroll-track" aria-hidden="true"><div ref={bar} className="landing-scroll-progress" /></div>
      <div className="landing-nav-shell">
        <Link href="/" className="landing-brand" aria-label="AI Resume Analyser home">
          <span className="landing-brand-mark"><FileSearch size={19} aria-hidden="true" /></span>
          <span>AI Resume <b>Analyser</b></span>
        </Link>
        <nav className="landing-nav-links" aria-label="Main navigation">
          {links.map((link) => <Link href={link.href} key={link.href}>{link.label}</Link>)}
        </nav>
        <div className="landing-nav-actions">
          <ThemeToggle className="landing-desktop-theme" />
          <button type="button" className="landing-motion-toggle" onClick={() => setMode(mode === "full" ? "reduced" : "full")} aria-label={`Motion: ${mode}. Switch to ${mode === "full" ? "reduced" : "full"} motion`}>
            Motion: <span>{mode === "full" ? "Full" : "Reduced"}</span>
          </button>
          <Link className="landing-login" href="/login">Log in</Link>
          <Link className="landing-button landing-button-small" href="/signup">Get started <ArrowUpRight size={15} aria-hidden="true" /></Link>
          <button type="button" className="landing-menu-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="landing-mobile-nav" aria-label={open ? "Close navigation menu" : "Open navigation menu"}>
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {open && <nav id="landing-mobile-nav" className="landing-mobile-nav" aria-label="Mobile navigation">
        {links.map((link) => <Link href={link.href} key={link.href} onClick={() => setOpen(false)}>{link.label}</Link>)}
        <Link href="/contact" onClick={() => setOpen(false)}>Contact</Link>
        <Link href="/login" onClick={() => setOpen(false)}>Log in</Link>
        <Link href="/signup" onClick={() => setOpen(false)}>Get started <ArrowUpRight size={16} aria-hidden="true" /></Link>
        <ThemeToggle className="landing-mobile-theme" />
        <button type="button" className="landing-mobile-motion" onClick={() => setMode(mode === "full" ? "reduced" : "full")} aria-label={`Motion: ${mode}. Switch to ${mode === "full" ? "reduced" : "full"} motion`}>
          Motion: {mode === "full" ? "Full" : "Reduced"}
        </button>
      </nav>}
    </header>
  );
}
