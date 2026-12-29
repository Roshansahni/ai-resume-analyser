import { expect, test, type Page } from "@playwright/test";

const fixtureMode = process.env.E2E_WORKSPACE_FIXTURE === "true";
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

async function signIn(page: Page) {
  if (fixtureMode) return;
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/dashboard/, { timeout: 30_000 });
}

const pages = [
  { url: "/dashboard", heading: /welcome back/i, current: "Overview" },
  { url: "/resumes", heading: /your resumes/i, current: "Resumes" },
  { url: "/jobs", heading: /job descriptions/i, current: "Jobs" },
  { url: "/analysis", heading: /resume analysis/i, current: "Analysis" },
  { url: "/settings", heading: /profile settings/i, current: "Settings" },
  { url: "/upload", heading: /add a resume for analysis/i, current: "Upload resume" },
];

for (const width of [375, 768, 1280, 1920]) {
  test(`workspace pages share responsive navigation at ${width}px`, async ({ page }) => {
    test.skip(!fixtureMode && (!email || !password), "Set test-account credentials or run against the isolated fixture server.");
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await signIn(page);
    for (const item of pages) {
      await page.goto(item.url);
      await expect(page.getByRole("heading", { name: item.heading, level: 1 })).toBeVisible();
      await expect(page.getByRole("link", { name: item.current, exact: true })).toHaveAttribute("aria-current", "page");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), item.url).toBeTruthy();
    }
    await page.getByRole("button", { name: /switch to light theme/i }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
    const dropzoneContrast = await page.locator(".resume-dropzone p").first().evaluate((element) => {
      const rgb = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const luminance = (color: number[]) => color.map((value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
      const text = luminance(rgb(getComputedStyle(element).color));
      const background = luminance(rgb(getComputedStyle(element.parentElement!).backgroundColor));
      return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
    });
    expect(dropzoneContrast).toBeGreaterThanOrEqual(4.5);
    await page.goto("/dashboard");
    await expect(page.locator("html")).toHaveClass(/light/);
    await expect(page.getByRole("heading", { name: /welcome back/i, level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("explains when the hosting service rejects an oversized request", async ({ page }) => {
  test.skip(!fixtureMode && (!email || !password), "Set test-account credentials or run against the isolated fixture server.");
  await signIn(page);
  await page.goto("/upload");
  await page.route("**/api/resumes/upload", (route) => route.fulfill({ status: 413, body: "Payload too large" }));
  await page.locator('input[type="file"]').setInputFiles({ name: "example.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 fixture") });
  await page.getByRole("button", { name: /upload and extract text/i }).click();
  await expect(page.getByText(/too large for the hosting service/i)).toBeVisible();
});
