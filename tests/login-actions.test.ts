import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

// Exercise the real server actions with a synthetic, in-memory auth provider.
// No email, password, session, or request in this file reaches a live service.
const require = createRequire(import.meta.url);
const loader = require("node:module") as { _load: (...args: unknown[]) => unknown };
const originalLoad = loader._load;
const fixtureEmail = "candidate@example.test";
const fixturePassword = "synthetic-password-123";
let sessionActive = false;
let signOutCalls = 0;

const fakeAuth = {
  async signInWithPassword(input: { email: string; password: string }) {
    if (input.email === fixtureEmail && input.password === fixturePassword) {
      sessionActive = true;
      return { error: null };
    }
    return { error: { name: "AuthApiError", status: 400, message: "Invalid login credentials" } };
  },
  async signOut() { sessionActive = false; signOutCalls += 1; return { error: null }; },
};

class TestRedirect extends Error {
  constructor(readonly path: string) { super("Synthetic redirect"); }
}

loader._load = function (...args: unknown[]) {
  if (args[0] === "@/lib/supabase/server") return { createClient: async () => ({ auth: fakeAuth }) };
  if (args[0] === "next/navigation") return { redirect: (path: string) => { throw new TestRedirect(path); } };
  if (args[0] === "next/headers") return { headers: async () => new Headers({ host: "example.test" }) };
  return originalLoad.apply(loader, args);
};

const { signIn } = require("../src/app/auth/actions") as typeof import("../src/app/auth/actions");
const { signOut } = require("../src/app/dashboard/actions") as typeof import("../src/app/dashboard/actions");

test("the login and logout actions call the auth provider and return safe destinations", async () => {
  sessionActive = false;
  signOutCalls = 0;
  const result = await signIn({ email: fixtureEmail, password: fixturePassword, nextPath: "/analysis" });
  assert.deepEqual(result, { status: "signed-in", redirectTo: "/analysis" });
  assert.equal(sessionActive, true);
  await assert.rejects(signOut(), (error: unknown) => error instanceof TestRedirect && error.path === "/");
  assert.equal(signOutCalls, 1);
  assert.equal(sessionActive, false);
});

test("incorrect credentials produce the same generic result without logging credentials", async () => {
  const errors: unknown[][] = [];
  const previousError = console.error;
  console.error = (...args: unknown[]) => { errors.push(args); };
  try {
    const wrongPassword = await signIn({ email: fixtureEmail, password: "incorrect-password" });
    const unknownUser = await signIn({ email: "unknown@example.test", password: fixturePassword });
    assert.deepEqual(wrongPassword, unknownUser);
    assert.equal(wrongPassword.status, "error");
    assert.doesNotMatch(JSON.stringify(errors), /candidate@example\.test|unknown@example\.test|synthetic-password|incorrect-password/i);
  } finally {
    console.error = previousError;
  }
});

test("login rejects off-site return destinations", async () => {
  const result = await signIn({ email: fixtureEmail, password: fixturePassword, nextPath: "//example.test/redirect" });
  assert.deepEqual(result, { status: "signed-in", redirectTo: "/dashboard" });
});
