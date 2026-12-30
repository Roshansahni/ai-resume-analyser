import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { NextRequest } from "next/server";

// These are synthetic values held only in memory by this test provider. No
// requests, recovery emails, accounts, or passwords reach a live service.
const require = createRequire(import.meta.url);
const loader = require("node:module") as { _load: (...args: unknown[]) => unknown };
const originalLoad = loader._load;
const knownEmail = "candidate@example.test";
const validToken = "synthetic+token/=";
let password = "old-synthetic-password";
let tokenUsed = false;
let sessionActive = false;
let mailCount = 0;
let lastRedirect = "";
let providerFailure = false;

const auth = {
  async resetPasswordForEmail(email: string, options: { redirectTo: string }) {
    if (providerFailure) return { error: { name: "AuthApiError", status: 503 } };
    lastRedirect = options.redirectTo;
    if (email === knownEmail) mailCount += 1;
    return { error: null };
  },
  async verifyOtp(input: { token_hash: string; type: string }) {
    if (input.type !== "recovery" || input.token_hash !== validToken || tokenUsed) {
      return { error: { name: "AuthApiError", status: 403 } };
    }
    tokenUsed = true;
    sessionActive = true;
    return { error: null };
  },
  async exchangeCodeForSession() { return { data: {}, error: { name: "AuthApiError", status: 403 } }; },
  async getUser() { return { data: { user: sessionActive ? { id: "synthetic-user" } : null }, error: null }; },
  async updateUser(input: { password: string }) { password = input.password; return { error: null }; },
  async signOut() { sessionActive = false; return { error: null }; },
  async signInWithPassword(input: { email: string; password: string }) {
    return { error: input.email === knownEmail && input.password === password ? null : { name: "AuthApiError", status: 400, message: "Invalid login credentials" } };
  },
};

loader._load = function (...args: unknown[]) {
  if (args[0] === "@/lib/supabase/server") return { createClient: async () => ({ auth }), createRecoveryClient: () => ({ auth }) };
  if (args[0] === "next/headers") return { headers: async () => new Headers({ host: "localhost:3000" }) };
  return originalLoad.apply(loader, args);
};
const { GET } = require("../src/app/auth/confirm/route") as typeof import("../src/app/auth/confirm/route");
const { requestPasswordReset, updatePassword, signIn } = require("../src/app/auth/actions") as typeof import("../src/app/auth/actions");
loader._load = originalLoad;

function callback(token: string) {
  const url = new URL("http://localhost:3000/auth/confirm");
  url.searchParams.set("type", "recovery");
  url.searchParams.set("token_hash", token);
  return GET(new NextRequest(url));
}

test("recovery requests give the same response for known and unknown addresses", async () => {
  mailCount = 0;
  providerFailure = false;
  const known = await requestPasswordReset({ email: knownEmail });
  const unknown = await requestPasswordReset({ email: "unknown@example.test" });
  assert.deepEqual(known, unknown);
  assert.equal(known.status, "success");
  assert.equal(mailCount, 1);
  assert.equal(new URL(lastRedirect).pathname, "/auth/confirm");
});

test("configured application origin is used for recovery links", async () => {
  const previous = process.env.APP_URL;
  process.env.APP_URL = "https://app.example.test";
  try {
    await requestPasswordReset({ email: knownEmail });
    assert.equal(new URL(lastRedirect).origin, "https://app.example.test");
  } finally {
    if (previous === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous;
  }
});

test("a valid encoded callback opens reset, updates the password, and rejects reuse", async () => {
  password = "old-synthetic-password";
  tokenUsed = false;
  sessionActive = false;
  const response = await callback(validToken);
  assert.equal(response.status, 307);
  assert.equal(new URL(response.headers.get("location")!).pathname, "/reset-password");
  assert.equal((await updatePassword({ password: "new-synthetic-password" })).status, "success");
  assert.equal(sessionActive, false);
  const originalError = console.error;
  console.error = () => undefined;
  try {
    assert.equal((await signIn({ email: knownEmail, password: "old-synthetic-password" })).status, "error");
    assert.equal((await signIn({ email: knownEmail, password: "new-synthetic-password" })).status, "signed-in");
  } finally { console.error = originalError; }
  const reused = await callback(validToken);
  assert.equal(reused.status, 307);
  assert.equal(new URL(reused.headers.get("location")!).pathname, "/reset-password");
  assert.equal(new URL(reused.headers.get("location")!).search, "?error=recovery-link");
});

test("invalid and expired callbacks show a reset-page error without exposing the input", async () => {
  for (const invalid of ["invalid", "expired", "tampered"]) {
    const response = await callback(invalid);
    assert.equal(response.status, 307);
    const destination = new URL(response.headers.get("location")!);
    assert.equal(destination.pathname, "/reset-password");
    assert.equal(destination.search, "?error=recovery-link");
    assert.ok(!destination.href.includes(invalid));
  }
});

test("short passwords and unavailable services do not change a password", async () => {
  sessionActive = true;
  password = "old-synthetic-password";
  assert.equal((await updatePassword({ password: "" })).status, "error");
  assert.equal((await updatePassword({ password: "short" })).status, "error");
  assert.equal(password, "old-synthetic-password");
  providerFailure = true;
  const originalError = console.error;
  console.error = () => undefined;
  try {
    assert.equal((await requestPasswordReset({ email: knownEmail })).status, "error");
  } finally { console.error = originalError; providerFailure = false; }
});

test("an email opened without request cookies verifies on submit and fails closed on replay", async () => {
  sessionActive = false;
  tokenUsed = false;
  const input = { password: "replacement-synthetic-password", tokenHash: validToken };
  assert.equal((await updatePassword(input)).status, "success");
  assert.ok(tokenUsed);
  assert.equal(password, input.password);
  sessionActive = true;
  assert.equal((await updatePassword({ ...input, password: "should-never-save" })).status, "error");
  assert.equal(password, input.password);
  sessionActive = false;
});

test("missing browser verifier is distinguished from expiry", async () => {
  const original = auth.exchangeCodeForSession;
  auth.exchangeCodeForSession = async () => ({
    data: {}, error: { name: "AuthPKCECodeVerifierMissingError", status: 400, code: "pkce_code_verifier_not_found" },
  });
  try {
    const response = await GET(new NextRequest("http://localhost:3000/auth/confirm?code=synthetic&next=/reset-password"));
    assert.equal(response.headers.get("location"), "http://localhost:3000/reset-password?error=recovery-browser");
  } finally { auth.exchangeCodeForSession = original; }
});

test("a stripped email link cannot update the browser's existing account", async () => {
  sessionActive = true;
  const before = password;
  try {
    assert.equal((await updatePassword({ tokenHash: "", password: "never-saved-synthetic" })).status, "error");
    assert.equal(password, before);
  } finally { sessionActive = false; }
});

test("the default email callback carries its fragment to the reset page without a verifier", async () => {
  const response = await GET(new NextRequest("http://localhost:3000/auth/confirm?next=%2Freset-password"));
  assert.equal(response.headers.get("location"), "http://localhost:3000/reset-password?recovery=session");
});
