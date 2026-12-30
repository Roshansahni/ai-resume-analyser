import { expect, test } from "@playwright/test";

// Run only against an explicitly isolated local app with a synthetic auth adapter.
// This test never uses a real account or contacts Supabase.
test("login and logout UI work with a synthetic local auth provider", async ({ page, context }) => {
  test.skip(process.env.E2E_LOGIN_FIXTURE !== "true", "Requires the isolated synthetic auth fixture server.");
  await page.goto("/login");
  await page.getByLabel("Email address").fill("candidate@example.test");
  await page.getByLabel("Password", { exact: true }).fill("incorrect-password");
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await expect(page.getByText("Unable to sign in")).toBeVisible();
  await expect(page.getByText(/check your email and password/i)).toBeVisible();
  expect((await context.cookies()).some((cookie) => cookie.name === "fixture-session")).toBe(false);

  await page.getByLabel("Password", { exact: true }).fill("synthetic-password-123");
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/dashboard$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /welcome back/i, level: 1 })).toBeVisible();
  expect((await context.cookies()).some((cookie) => cookie.name === "fixture-session")).toBe(true);

  await page.getByRole("button", { name: /log out/i }).click();
  await page.waitForURL(/\/$/, { timeout: 20_000 });
  expect((await context.cookies()).some((cookie) => cookie.name === "fixture-session")).toBe(false);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=/);
});
