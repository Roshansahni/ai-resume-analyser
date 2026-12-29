import { expect, test } from "@playwright/test";

test("health is public while workspace and upload remain protected", async ({ request }) => {
  const health = await request.get("/api/health", { maxRedirects: 0 });
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });
  expect(health.headers()["cache-control"]).toBe("no-store");

  const dashboard = await request.get("/dashboard", { maxRedirects: 0 });
  expect(dashboard.status()).toBe(307);
  expect(dashboard.headers().location).toMatch(/\/login/);

  const upload = await request.post("/api/resumes/upload", { maxRedirects: 0 });
  expect(upload.status()).toBe(401);
});
