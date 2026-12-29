import { expect, test } from "@playwright/test";

for (const width of [375, 1280]) {
  test(`support and error pages use the shared theme at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const item of [
      { url: "/about", title: /resume feedback that is practical/i },
      { url: "/faq", title: /clear answers before you get started/i },
      { url: "/contact", title: /get the right help/i },
      { url: "/auth/error", title: /couldn’t verify that link/i },
      { url: "/faq/missing-page-for-test", title: /couldn’t find that page/i },
    ]) {
      await page.goto(item.url);
      await expect(page.getByRole("heading", { name: item.title, level: 1 })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), item.url).toBeTruthy();
    }
    await page.getByRole("button", { name: /switch to light theme/i }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
    expect(errors).toEqual([]);
  });
}
