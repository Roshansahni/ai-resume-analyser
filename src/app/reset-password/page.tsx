import type { Metadata } from "next";

import { PasswordRecoveryForm } from "@/components/auth/password-recovery-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Complete the secure AI Resume Analyser password-reset flow.",
};

export default async function ResetPasswordPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <PasswordRecoveryForm mode="reset" recoveryLinkFailed={error === "recovery-link" || error === "recovery-browser"} missingVerifier={error === "recovery-browser"} />;
}
