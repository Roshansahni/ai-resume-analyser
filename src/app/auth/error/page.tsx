import Link from "next/link";
import { PublicPage } from "@/components/marketing/public-shell";

export default function AuthErrorPage() {
  return <PublicPage><section className="public-status"><div className="public-status-card"><p className="public-status-kicker">ACCOUNT ACCESS</p><h1>We couldn’t verify that link.</h1><p>The link may have expired or already been used. Try signing in, or create your account again.</p><div className="public-status-actions"><Link className="public-cta" href="/login">Go to login</Link><Link className="public-status-secondary" href="/signup">Create account</Link></div></div></section></PublicPage>;
}
