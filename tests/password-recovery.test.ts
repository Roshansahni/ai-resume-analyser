import assert from "node:assert/strict";
import test from "node:test";

import { getConfirmationErrorPath, getConfirmationSuccessPath } from "../src/lib/auth/recovery";

test("verified recovery links open the password form even without a next parameter", () => {
  assert.equal(getConfirmationSuccessPath("/dashboard", "recovery"), "/reset-password");
  assert.equal(getConfirmationSuccessPath("/analysis", null), "/analysis");
  assert.equal(getConfirmationSuccessPath("/dashboard", "signup"), "/dashboard");
});

test("recovery callback errors stay on the reset page with an explanation", () => {
  assert.equal(getConfirmationErrorPath("/reset-password", null), "/reset-password?error=recovery-link");
  assert.equal(getConfirmationErrorPath("/dashboard", "recovery"), "/reset-password?error=recovery-link");
  assert.equal(getConfirmationErrorPath("/reset-password?step=1", null), "/reset-password?error=recovery-link");
});

test("other confirmation errors stay on the standard error page", () => {
  assert.equal(getConfirmationErrorPath("/dashboard", "signup"), "/auth/error");
  assert.equal(getConfirmationErrorPath("/dashboard", null), "/auth/error");
});
