import { expect, test } from "@playwright/test";
import { jsPDF } from "jspdf";

// These tests must run only through the isolated synthetic fixture runner.
test.skip(process.env.E2E_UPLOAD_FIXTURE !== "true", "Requires an isolated local upload fixture.");

function syntheticPdf() {
  const pdf = new jsPDF();
  pdf.text([
    "Experience", "Synthetic engineer 2020 - 2022", "Education", "Example University",
    "Skills", "Python SQL TypeScript", "Projects", "Synthetic project", "candidate@example.test",
  ], 20, 20);
  return Buffer.from(pdf.output("arraybuffer"));
}

test("a synthetic PDF goes from the browser through the real upload route", async ({ page }) => {
  const pageResponse = await page.goto("/upload");
  expect(pageResponse?.headers()["x-upload-test-fixture"]).toBe("synthetic");
  await page.locator('input[type="file"]').setInputFiles({ name: "synthetic.pdf", mimeType: "application/pdf", buffer: syntheticPdf() });
  const response = page.waitForResponse((result) => result.url().endsWith("/api/resumes/upload") && result.request().method() === "POST");
  await page.getByRole("button", { name: "Upload and extract text" }).click();
  expect((await response).status()).toBe(201);
  await expect(page.getByText("Text extracted successfully", { exact: false })).toBeVisible();
});

test("a disconnected upload shows an error without automatically sending the file twice", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/resumes/upload", async (route) => { requests += 1; await route.abort("failed"); });
  const pageResponse = await page.goto("/upload");
  expect(pageResponse?.headers()["x-upload-test-fixture"]).toBe("synthetic");
  await page.locator('input[type="file"]').setInputFiles({ name: "synthetic.pdf", mimeType: "application/pdf", buffer: syntheticPdf() });
  await page.getByRole("button", { name: "Upload and extract text" }).click();
  await expect(page.getByText("Upload failed", { exact: true })).toBeVisible();
  await expect(page.getByText(/upload connection was interrupted/i)).toBeVisible();
  expect(requests).toBe(1);
});
