import { expect, test, type Page } from "@playwright/test";
import { jsPDF } from "jspdf";

for (const width of [375, 768, 1280, 1920]) {
  test(`landing and authentication render at ${width}px with reduced motion and no WebGL`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      localStorage.setItem("resume-analyser-motion", "reduced");
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
        return (getContext as (...args: unknown[]) => unknown).call(this, type, ...args);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /make your next/i, level: 1 })).toBeVisible();
    await expect(page.locator(".landing-site")).toHaveAttribute("data-motion", "reduced");
    await expect(page.locator(".landing-site canvas")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await page.getByRole("button", { name: /switch to light theme/i }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: /create your account/i })).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/light/);
    expect(pageErrors).toEqual([]);
  });
}

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/dashboard/, { timeout: 30_000 });
}

test.describe("authenticated resume workflow", () => {
  test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run against a dedicated test account.");

  test("shows the non-resume rejection for an invoice PDF", async ({ page }) => {
    await signIn(page);
    await page.goto("/upload");
    const invoice = new jsPDF();
    invoice.text(["INVOICE", "Bill to: Example customer", "Amount due: 120", "Terms and conditions apply."], 20, 20);
    await page.locator('input[type="file"]').setInputFiles({ name: "invoice.pdf", mimeType: "application/pdf", buffer: Buffer.from(invoice.output("arraybuffer")) });
    const rejected = page.waitForResponse((response) => response.url().includes("/api/resumes/upload") && response.status() === 422);
    await page.getByRole("button", { name: /upload and extract text/i }).click();
    expect((await (await rejected).json()).error_code).toBe("NOT_A_RESUME");
    await expect(page.getByText(/couldn't detect a resume|not a resume/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /upload another file/i })).toBeVisible();
  });

  test("analysis page renders in reduced motion without WebGL", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      localStorage.setItem("resume-analyser-motion", "reduced");
      HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
    });
    await signIn(page);
    await page.goto("/analysis");
    await expect(page.getByRole("heading", { name: "Resume analysis" })).toBeVisible();
  });
});
