"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FileSearch, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

import { requestPasswordReset, updatePassword } from "@/app/auth/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import "./auth-form.css";

type Mode = "request" | "reset";

type Feedback = {
  type: "error" | "success";
  title: string;
  description: string;
};

const inputClassName = "auth-input";

export function PasswordRecoveryForm({ mode, recoveryLinkFailed = false, missingVerifier = false }: { mode: Mode; recoveryLinkFailed?: boolean; missingVerifier?: boolean }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<Feedback | null>(recoveryLinkFailed ? {
    type: "error",
    title: missingVerifier ? "Open the link in the original browser" : "This recovery link could not be verified",
    description: missingVerifier
      ? "This window is missing the browser data needed to verify the request. Request a fresh link and paste it directly into the browser profile where you requested it."
      : "Request a new link and use the latest email.",
  } : null);
  const [isLoading, setIsLoading] = useState(false);
  const isRequest = mode === "request";

  const credentials = useRef<URLSearchParams | null>(null);
  const [invalidSession, setInvalidSession] = useState(false);
  useEffect(() => {
    if (isRequest || credentials.current) return;
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    credentials.current = fragment;
    if (window.location.hash) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    if (new URLSearchParams(window.location.search).get("recovery") === "session" &&
        (fragment.get("type") !== "recovery" || !fragment.get("access_token") || !fragment.get("refresh_token"))) {
      queueMicrotask(() => {
        setInvalidSession(true);
        setFeedback({ type: "error", title: "This recovery link could not be verified",
          description: "Request a new link and open the latest email. Keep this window open until you finish." });
      });
    }
  }, [isRequest]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setIsLoading(true);

    const formData = new FormData(event.currentTarget);

    try {
      if (isRequest) {
        const result = await requestPasswordReset({
          email: String(formData.get("email") ?? ""),
        });

        setFeedback({
          type: result.status === "error" ? "error" : "success",
          title: result.title,
          description: result.description,
        });
        return;
      }

      const password = String(formData.get("password") ?? "");
      const confirmPassword = String(formData.get("confirmPassword") ?? "");

      if (password !== confirmPassword) {
        setFeedback({
          type: "error",
          title: "Passwords do not match",
          description: "Enter the same password in both fields.",
        });
        return;
      }

      const fragment = credentials.current;
      const mode = new URLSearchParams(window.location.search).get("recovery");
      const result = mode === "session"
        ? await updatePassword({ password, recoverySession: {
            access_token: fragment?.get("type") === "recovery" ? fragment.get("access_token") ?? "" : "",
            refresh_token: fragment?.get("refresh_token") ?? "",
          } })
        : await updatePassword({ password, tokenHash: fragment?.get("token_hash") ?? (mode === "email" ? "" : undefined) });
      if (result.status === "success") credentials.current = new URLSearchParams();
      setFeedback({
        type: result.status === "error" ? "error" : "success",
        title: result.title,
        description: result.description,
      });

      if (result.status === "success" && result.redirectTo) {
        router.refresh();
        window.setTimeout(() => router.replace(result.redirectTo!), 850);
      }
    } catch {
      setFeedback({
        type: "error",
        title: "Something went wrong",
        description: "We could not complete the request. Check your connection and try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <header className="auth-header">
          <Link href="/" className="auth-brand" aria-label="AI Resume Analyser home">
            <span className="auth-brand-mark"><FileSearch size={19} aria-hidden="true" /></span>
            <span>AI Resume <strong>Analyser</strong></span>
          </Link>
          <div className="auth-header-actions"><ThemeToggle /><Link href="/" className="auth-back"><ArrowLeft size={15} aria-hidden="true" /> Back to home</Link></div>
        </header>

        <div className="auth-layout">
          <section className="auth-intro" aria-labelledby="recovery-intro-title">
            <p className="auth-kicker"><span /> YOUR PRIVATE WORKSPACE</p>
            <h1 id="recovery-intro-title">A fresh start.<br /><em>Right where you left off.</em></h1>
            <p className="auth-intro-copy">Regain access to your workspace and get back to preparing for the opportunities ahead.</p>
            <div className="auth-illustration" aria-hidden="true">
              <div className="auth-illustration-glow" />
              <div className="auth-floating-card auth-floating-card-back" />
              <div className="auth-floating-card auth-floating-card-front">
                <div className="auth-document-head"><span /><div><i /><i /></div></div>
                <div className="auth-document-lines"><i /><i /><i /><i /><i /><i /></div>
                <div className="auth-document-bottom"><span /><span /><span /></div>
              </div>
              <div className="auth-floating-badge"><Sparkles size={15} /><span>YOUR RESUME, CLEARER</span></div>
            </div>
            <div className="auth-trust"><span><Check size={14} /> Secure recovery</span><span><Check size={14} /> Private workspace</span><span><Check size={14} /> Your next move</span></div>
          </section>

          <section className="auth-panel" aria-labelledby="recovery-form-title">
            <div className="auth-panel-top"><span>SECURE ACCOUNT RECOVERY</span><ShieldCheck size={17} aria-hidden="true" /></div>
            <div className="auth-panel-heading">
              <p className="auth-panel-kicker">{isRequest ? "LET’S GET YOU BACK IN" : "ONE FINAL STEP"}</p>
              <h2 id="recovery-form-title">{isRequest ? "Reset your password" : "Choose a new password"}</h2>
              <p>{isRequest
                ? "Enter your email and we will send a secure recovery link. Use the most recent link."
                : "Create a strong password for your AI Resume Analyser account."}</p>
            </div>
            <form className="auth-form" onSubmit={handleSubmit}>
              {isRequest ? (
                <div className="space-y-2">
                  <Label htmlFor="email" className="auth-label">Email address</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    maxLength={254}
                    className={inputClassName}
                    required
                  />
                </div>
              ) : (
                <fieldset disabled={recoveryLinkFailed || invalidSession} className="grid gap-5">
                  <div className="space-y-2">
                    <Label htmlFor="password" className="auth-label">New password</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      minLength={8}
                      className={inputClassName}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword" className="auth-label">Confirm new password</Label>
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Repeat your new password"
                      minLength={8}
                      className={inputClassName}
                      required
                    />
                  </div>
                </fieldset>
              )}

              {feedback ? (
                <Alert variant={feedback.type === "error" ? "destructive" : "default"} aria-live="polite" className={feedback.type === "error" ? "auth-alert auth-alert-error" : "auth-alert auth-alert-success"}>
                  <AlertTitle>{feedback.title}</AlertTitle>
                  <AlertDescription>{feedback.description}</AlertDescription>
                </Alert>
              ) : null}

              <Button type="submit" className="auth-submit" disabled={isLoading || (!isRequest && (recoveryLinkFailed || invalidSession))}>
                {isLoading ? (
                  <><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Please wait</>
                ) : (
                  <>{isRequest ? "Send recovery link" : "Update password"}<ArrowRight className="size-4" aria-hidden="true" /></>
                )}
              </Button>
            </form>

            {!isRequest && (recoveryLinkFailed || invalidSession) ? (
              <p className="auth-alternate"><Link href="/forgot-password" className="auth-alternate-link">Request a new recovery link</Link></p>
            ) : null}

            <p className="auth-alternate">
              Remembered your password?{" "}
              <Link href="/login" className="auth-alternate-link">Sign in</Link>
            </p>
            <p className="auth-security"><ShieldCheck size={14} aria-hidden="true" /> Secure access to your workspace.</p>
          </section>
        </div>
        <footer className="auth-footer"><span>© {new Date().getFullYear()} AI Resume Analyser</span><span>DESIGNED FOR YOUR NEXT OPPORTUNITY</span></footer>
      </div>
    </main>
  );
}
