import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const loader = require("node:module") as { _load: (...args: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = function (...args: unknown[]) {
  return args[0] === "server-only" ? {} : originalLoad.apply(loader, args);
};
const { createAiResumeFeedback } = require("../src/lib/ai/resume-feedback") as typeof import("../src/lib/ai/resume-feedback");
const input = { rawText: "Experience: Built a React dashboard for 250 users.", deterministicSuggestions: [] };

test("missing AI key fails clearly without making a network request", async () => {
  const previous = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try { await assert.rejects(createAiResumeFeedback(input), /not configured/i); }
  finally { if (previous === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous; }
});

test("mocked AI failures never expose the upstream message or private content", async () => {
  const failures: Array<() => Promise<string>> = [
    async () => { throw Object.assign(new Error("private credential"), { status: 401 }); },
    async () => { throw Object.assign(new Error("private provider response"), { status: 429 }); },
    async () => { throw new TypeError("private network details"); },
    async () => "",
    async () => "not json",
    async () => "```json\n{}\n```",
    async () => JSON.stringify({ is_resume: true }),
  ];
  for (const transport of failures) {
    await assert.rejects(createAiResumeFeedback(input, { transport, retries: 0 }), (error: Error) => {
      assert.match(error.message, /could not be generated/i);
      assert.doesNotMatch(error.message, /private|250 users/);
      return true;
    });
  }
});
