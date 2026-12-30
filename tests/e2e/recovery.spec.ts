import { expect, test } from "@playwright/test";

for (const width of [375, 1280]) {
  test(`password recovery uses the updated responsive design at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/forgot-password");
    await expect(page.locator(".auth-page")).toBeVisible();
    await expect(page.getByRole("heading", { name: /reset your password/i })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByRole("button", { name: /send recovery link/i })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();

    await page.getByRole("button", { name: /switch to light theme/i }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
    await page.goto("/reset-password");
    await expect(page.locator(".auth-page")).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/light/);
    await expect(page.getByRole("heading", { name: /choose a new password/i })).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("example-password-1");
    await page.getByLabel("Confirm new password").fill("example-password-2");
    await page.getByRole("button", { name: /update password/i }).click();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("missing browser data gets specific guidance and disables password entry", async ({ page }) => {
  await page.goto("/reset-password?error=recovery-browser");
  await expect(page.getByText("Open the link in the original browser")).toBeVisible();
  await expect(page.getByLabel("New password", { exact: true })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Request a new recovery link" })).toHaveAttribute("href", "/forgot-password");
});

test("a missing or non-recovery session cannot submit a password", async ({ page }) => {
  for (const hash of ["", "#type=signup&access_token=mock&refresh_token=mock"]) {
    await page.goto("/auth/confirm?next=%2Freset-password" + hash);
    await expect(page.getByText("This recovery link could not be verified")).toBeVisible();
    await expect(page.locator("#password")).toBeDisabled();
    expect(new URL(page.url()).hash).toBe("");
  }
});
