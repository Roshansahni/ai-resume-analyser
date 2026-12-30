"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FileSearch, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "@/app/auth/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import "./auth-form.css";

type AuthMode = "login" | "signup";

type AuthFormProps = {
  mode: AuthMode;
};

type Feedback = {
  type: "error" | "success";
  title: string;
  description: string;
};

const inputClassName = "auth-input";

function getSafeNextPath(value: string | null) {
  return value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !/[\r\n]/.test(value)
    ? value
    : "/dashboard";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [feedback, setFeedback] = useState<Feedback | null>(
    mode === "login" && searchParams.get("password") === "updated"
      ? { type: "success", title: "Password updated", description: "Sign in with your new password." }
      : null,
  );
  const [isLoading, setIsLoading] = useState(false);

  const isSignup = mode === "signup";
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const alternateAuthPath =
    (isSignup ? "/login" : "/signup") +
    (nextPath === "/dashboard" ? "" : `?next=${encodeURIComponent(nextPath)}`);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setIsLoading(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const fullName = String(formData.get("fullName") ?? "").trim();
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (isSignup && !fullName) {
      setFeedback({
        type: "error",
        title: "Full name is required",
        description: "Enter your name before creating an account.",
      });
      setIsLoading(false);
      return;
    }

    if (isSignup && fullName.length > 120) {
      setFeedback({
        type: "error",
        title: "Name is too long",
        description: "Use a name with 120 characters or fewer.",
      });
      setIsLoading(false);
      return;
    }

    if (password.length < 8) {
      setFeedback({
        type: "error",
        title: "Choose a longer password",
        description: "Your password must contain at least 8 characters.",
      });
      setIsLoading(false);
      return;
    }

    if (isSignup && password !== confirmPassword) {
      setFeedback({
        type: "error",
        title: "Passwords do not match",
        description: "Enter the same password in both password fields.",
      });
      setIsLoading(false);
      return;
    }

    try {
      const result = isSignup
        ? await signUp({ email, password, fullName, nextPath })
        : await signIn({ email, password, nextPath });

      if (result.status === "error") {
        setFeedback({
          type: "error",
          title: result.title,
          description: result.description,
        });
        return;
      }

      if (result.status === "confirmation-required") {
        setFeedback({
          type: "success",
          title: "Check your email",
          description:
            "We sent a confirmation link to your email address. Open it to activate your account.",
        });
        return;
      }

      router.push(result.redirectTo);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        title: "Something went wrong",
        description:
          "We could not complete the request. Check your connection and try again.",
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
          <section className="auth-intro" aria-labelledby="auth-intro-title">
            <p className="auth-kicker"><span /> YOUR NEXT CHAPTER STARTS HERE</p>
            <h1 id="auth-intro-title">A little more clarity.<br /><em>A lot more confidence.</em></h1>
            <p className="auth-intro-copy">A thoughtful space to understand your resume, explore your strengths, and prepare for the opportunities ahead.</p>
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
            <div className="auth-trust"><span><Check size={14} /> Thoughtful insights</span><span><Check size={14} /> Secure account</span><span><Check size={14} /> Your next move</span></div>
          </section>

          <section className="auth-panel" aria-labelledby="auth-form-title">
            <div className="auth-panel-top"><span>YOUR PRIVATE WORKSPACE</span><ShieldCheck size={17} aria-hidden="true" /></div>
            <div className="auth-panel-heading">
              <p className="auth-panel-kicker">{isSignup ? "LET’S GET STARTED" : "GOOD TO SEE YOU AGAIN"}</p>
              <h2 id="auth-form-title">{isSignup ? "Create your account." : "Welcome back."}</h2>
              <p>{isSignup ? "Start analysing your resume and matching it to opportunities." : "Sign in to continue to your resume analysis workspace."}</p>
            </div>
            <form className="auth-form" onSubmit={handleSubmit}>
              {isSignup ? (
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="auth-label">
                    Full name
                  </Label>
                  <Input
                    id="fullName"
                    name="fullName"
                    placeholder="Your full name"
                    autoComplete="name"
                    className={inputClassName}
                    maxLength={120}
                    required
                  />
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="email" className="auth-label">
                  Email address
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  className={inputClassName}
                  maxLength={254}
                  required
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password" className="auth-label">
                    Password
                  </Label>
                  {!isSignup ? (
                    <Link
                      href="/forgot-password"
                      className="auth-forgot-link"
                    >
                      Forgot password?
                    </Link>
                  ) : null}
                </div>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="At least 8 characters"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  minLength={8}
                  className={inputClassName}
                  required
                />
              </div>

              {isSignup ? (
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="auth-label">
                    Confirm password
                  </Label>
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    minLength={8}
                    className={inputClassName}
                    required
                  />
                </div>
              ) : null}

              {feedback ? (
                <Alert
                  variant={feedback.type === "error" ? "destructive" : "default"}
                  aria-live="polite"
                  className={feedback.type === "error" ? "auth-alert auth-alert-error" : "auth-alert auth-alert-success"}
                >
                  <AlertTitle>{feedback.title}</AlertTitle>
                  <AlertDescription>{feedback.description}</AlertDescription>
                </Alert>
              ) : null}

              <Button
                type="submit"
                className="auth-submit"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    Please wait
                  </>
                ) : (
                  <>
                    {isSignup ? "Create account" : "Sign in"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>

            <p className="auth-alternate">
              {isSignup ? "Already have an account?" : "New to AI Resume Analyser?"}{" "}
              <Link
                href={alternateAuthPath}
                className="auth-alternate-link"
              >
                {isSignup ? "Sign in" : "Create an account"}
              </Link>
            </p>
            <p className="auth-security"><ShieldCheck size={14} aria-hidden="true" /> Secure access to your workspace.</p>
          </section>
        </div>
        <footer className="auth-footer"><span>© {new Date().getFullYear()} AI Resume Analyser</span><span>DESIGNED FOR YOUR NEXT OPPORTUNITY</span></footer>
      </div>
    </main>
  );
}
