// Runs browser upload checks against a temporary app and synthetic in-memory adapter.
// Environment files and real accounts are never copied or used.
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = await mkdtemp(join(tmpdir(), "resume-upload-fixture-"));
let server;
try {
  for (const item of ["src", "public", "package.json", "next.config.ts", "postcss.config.mjs", "tsconfig.json", "playwright.config.ts"]) {
    await cp(join(root, item), join(scratch, item), { recursive: true });
  }
  await mkdir(join(scratch, "tests/e2e"), { recursive: true });
  await cp(join(root, "tests/e2e/upload-fixture.spec.ts"), join(scratch, "tests/e2e/upload-fixture.spec.ts"));
  await symlink(join(root, "node_modules"), join(scratch, "node_modules"), "junction");
  for (const name of ["server", "proxy"]) {
    const fixture = await readFile(join(root, `tests/fixtures/upload/supabase-${name}.txt`));
    await writeFile(join(scratch, `src/lib/supabase/${name}.ts`), fixture);
  }
  const port = await new Promise((resolvePort, reject) => {
    const listener = createServer();
    listener.on("error", reject);
    listener.listen(0, "127.0.0.1", () => {
      const address = listener.address();
      if (!address || typeof address === "string") return reject(new Error("No local port available"));
      listener.close(() => resolvePort(address.port));
    });
  });
  const env = Object.fromEntries(["PATH", "HOME", "TMPDIR", "SYSTEMROOT", "PLAYWRIGHT_BROWSERS_PATH"].filter((key) => process.env[key]).map((key) => [key, process.env[key]]));
  Object.assign(env, { NEXT_TELEMETRY_DISABLED: "1", RESUME_CLASSIFIER_USE_LLM: "false", E2E_UPLOAD_FIXTURE: "true", E2E_BASE_URL: `http://localhost:${port}` });
  server = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--port", String(port)], { cwd: scratch, env, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolveReady, reject) => {
    const timer = setTimeout(() => reject(new Error("Fixture server did not start within 30 seconds")), 30_000);
    const onData = (chunk) => {
      if (chunk.toString().includes("Ready in")) { clearTimeout(timer); resolveReady(); }
    };
    server.stdout.on("data", onData);
    server.stderr.on("data", onData);
    server.on("error", (error) => { clearTimeout(timer); reject(error); });
    server.on("exit", (code) => { clearTimeout(timer); reject(new Error(`Fixture server exited: ${code}`)); });
  });
  server.stdout.resume();
  server.stderr.resume();
  const browser = spawn(process.execPath, [join(root, "node_modules/@playwright/test/cli.js"), "test", "tests/e2e/upload-fixture.spec.ts", "--reporter=line"], { cwd: scratch, env, stdio: "inherit" });
  const status = await new Promise((resolveExit, reject) => { browser.on("error", reject); browser.on("exit", (code) => resolveExit(code ?? 1)); });
  if (status !== 0) process.exitCode = 1;
} finally {
  if (server && server.exitCode === null) {
    server.kill();
    await new Promise((resolveExit) => { server.once("exit", resolveExit); setTimeout(resolveExit, 3000).unref(); });
  }
  await rm(scratch, { recursive: true, force: true });
}
