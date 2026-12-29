"use client";

import { PublicPage } from "@/components/marketing/public-shell";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PublicPage><section className="public-status"><div className="public-status-card"><p className="public-status-kicker">SOMETHING WENT WRONG</p><h1>We couldn’t load this page.</h1><p>Your data remains private. Please try again.</p><button className="public-cta" type="button" onClick={reset}>Try again</button></div></section></PublicPage>;
}
