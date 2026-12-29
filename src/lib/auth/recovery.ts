/** Recovery must open the password form even when the redirect has no next parameter. */
export function getConfirmationSuccessPath(next: string, type: string | null) {
  return type === "recovery" ? "/reset-password" : next;
}

/** Select a safe local error page without exposing tokens from the callback URL. */
export function getConfirmationErrorPath(next: string, type: string | null) {
  const isRecovery = type === "recovery" || next.split("?")[0] === "/reset-password";
  return isRecovery ? "/forgot-password?error=recovery-link" : "/auth/error";
}
