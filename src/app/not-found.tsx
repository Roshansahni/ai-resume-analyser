import Link from "next/link";
import { PublicPage } from "@/components/marketing/public-shell";

export default function NotFound() {
  return <PublicPage><section className="public-status"><div className="public-status-card"><p className="public-status-kicker">404 · PAGE NOT FOUND</p><h1>We couldn’t find that page.</h1><p>This page may have moved, or you may not have permission to access it.</p><Link className="public-cta" href="/dashboard">Go to dashboard</Link></div></section></PublicPage>;
}
