import Link from "next/link";
import type { ReactNode } from "react";
import { FileSearch } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export function PublicHeader() {
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link href="/" className="public-brand" aria-label="AI Resume Analyser home">
          <span className="public-brand-mark"><FileSearch size={19} aria-hidden="true" /></span>
          <span>AI Resume <strong>Analyser</strong></span>
        </Link>
        <div className="public-header-actions">
          <ThemeToggle />
          <Link href="/login" className="public-login">Log in</Link>
          <Link href="/signup" className="public-cta">Get started</Link>
        </div>
        <nav className="public-nav" aria-label="Main navigation">
          <Link href="/#features">Features</Link>
          <Link href="/#how-it-works">How it works</Link>
          <Link href="/about">About</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/login" className="public-mobile-login">Log in</Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div>
        <p>© {new Date().getFullYear()} AI Resume Analyser. Built for academic and professional use.</p>
        <nav aria-label="Footer navigation"><Link href="/about">About</Link><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link><Link href="/login">Sign in</Link></nav>
      </div>
    </footer>
  );
}

export function PublicPage({ children }: { children: ReactNode }) {
  return <main className="public-page"><PublicHeader />{children}<PublicFooter /></main>;
}
