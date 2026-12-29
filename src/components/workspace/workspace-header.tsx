import Link from "next/link";
import { FileSearch, LogOut, UploadCloud } from "lucide-react";

import { signOut } from "@/app/dashboard/actions";
import { ThemeToggle } from "@/components/theme-toggle";

type WorkspaceSection = "dashboard" | "resumes" | "jobs" | "analysis" | "settings" | "upload";

const links: { href: string; label: string; section: WorkspaceSection }[] = [
  { href: "/dashboard", label: "Overview", section: "dashboard" },
  { href: "/resumes", label: "Resumes", section: "resumes" },
  { href: "/jobs", label: "Jobs", section: "jobs" },
  { href: "/analysis", label: "Analysis", section: "analysis" },
  { href: "/settings", label: "Settings", section: "settings" },
];

export function WorkspaceHeader({ active }: { active: WorkspaceSection }) {
  return (
    <header className="workspace-header">
      <div className="workspace-header-inner">
        <Link href="/dashboard" className="workspace-brand" aria-label="AI Resume Analyser dashboard">
          <span className="workspace-brand-mark"><FileSearch size={19} aria-hidden="true" /></span>
          <span>AI Resume <strong>Analyser</strong></span>
        </Link>
        <div className="workspace-header-actions">
          <ThemeToggle />
          <Link className="workspace-upload-link" href="/upload" aria-label="Upload resume" aria-current={active === "upload" ? "page" : undefined}>
            <UploadCloud size={16} aria-hidden="true" /><span>Upload <span className="workspace-upload-word">resume</span></span>
          </Link>
          <form action={signOut}>
            <button className="workspace-logout" type="submit" aria-label="Log out"><LogOut size={17} aria-hidden="true" /><span>Log out</span></button>
          </form>
        </div>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          {links.map((link) => <Link key={link.section} href={link.href} aria-current={active === link.section ? "page" : undefined}>{link.label}</Link>)}
        </nav>
      </div>
    </header>
  );
}
