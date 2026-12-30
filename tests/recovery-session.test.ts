import assert from "node:assert/strict";
import test from "node:test";
import { createRecoveryClient } from "../src/lib/supabase/server";
import { updatePassword } from "../src/app/auth/actions";

test("default email works without shared cookies and rejects an invalid session", async (t) => {
  const previous = { ...process.env };
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://mock.example.test";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "mock-only";
  t.after(() => { process.env = previous; });
  const access = [{ alg: "HS256" }, { sub: "synthetic", exp: Math.floor(Date.now()/1000) + 3600 }, "mock"]
    .map(value => Buffer.from(JSON.stringify(value)).toString("base64url")).join(".");
  let changed = 0;
  let signedOut = false;
  let requested = false;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    if (path === "/auth/v1/recover") {
      assert.ok(!JSON.parse(String(init.body)).code_challenge);
      requested = true;
      return Response.json({});
    }
    if (signedOut || new Headers(init.headers).get("authorization") !== "Bearer " + access) {
      return Response.json({ message: "Invalid session" }, { status: 401 });
    }
    if (path === "/auth/v1/logout") {
      signedOut = true;
      return new Response(null, { status: 204 });
    }
    assert.equal(path, "/auth/v1/user");
    if (init.method === "PUT") changed++;
    return Response.json({ id: "synthetic", aud: "authenticated" });
  });
  await createRecoveryClient().auth.resetPasswordForEmail("candidate@example.test");
  assert.ok(requested);
  const input = { password: "synthetic-password", recoverySession: { access_token: access, refresh_token: "mock" } };
  assert.equal((await updatePassword({ ...input, recoverySession: { access_token: "invalid", refresh_token: "mock" } })).status, "error");
  assert.equal(changed, 0);
  const result = await updatePassword(input);
  assert.equal(result.status, "success");
  assert.ok(signedOut);
  assert.equal(changed, 1);
  assert.ok(!JSON.stringify(result).includes(access));
});
