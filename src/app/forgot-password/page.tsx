import type { Metadata } from "next";

import { PasswordRecoveryForm } from "@/components/auth/password-recovery-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Request a secure AI Resume Analyser password-reset link.",
};

export default async function ForgotPasswordPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <PasswordRecoveryForm mode="request" recoveryLinkFailed={error === "recovery-link"} />;
}
