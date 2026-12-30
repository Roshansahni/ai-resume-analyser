import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getConfirmationErrorPath, getConfirmationSuccessPath } from "@/lib/auth/recovery";

function getSafeNextPath(value: string | null) {
  if (
    value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !/[\r\n]/.test(value)
  ) {
    return value;
  }

  return "/dashboard";
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = getSafeNextPath(searchParams.get("next"));

  // The URL fragment is visible only to the browser. A redirect without a
  // fragment preserves it without putting credentials in a request URL.
  if (next === "/reset-password" && !code && !tokenHash && !searchParams.has("error")) {
    return NextResponse.redirect(new URL("/reset-password?recovery=session", origin), {
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  }

  try {
    const supabase = await createClient();

    if (code) {
      const flowId = searchParams.get("sb_flow_id");
      const { data, error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (error?.code === "pkce_code_verifier_not_found" && next === "/reset-password") {
        return NextResponse.redirect(new URL("/reset-password?error=recovery-browser", origin));
      }

      if (!error) {
        // Auth JS includes redirectType at runtime, although its public response
        // type does not declare that optional field.
        const redirectType = "redirectType" in data ? data.redirectType : null;
        return NextResponse.redirect(new URL(
          getConfirmationSuccessPath(next, typeof redirectType === "string" ? redirectType : null),
          origin,
        ));
      }
    }

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });

      if (!error) {
        return NextResponse.redirect(new URL(getConfirmationSuccessPath(next, type), origin));
      }
    }
  } catch (error) {
    console.error("Authentication confirmation failed", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
  }

  return NextResponse.redirect(new URL(getConfirmationErrorPath(next, type), origin));
}
