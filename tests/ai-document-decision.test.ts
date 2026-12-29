import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
const require = createRequire(import.meta.url);
const loader = require("node:module") as { _load: (...args: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = function (...args: unknown[]) { return args[0] === "server-only" ? {} : originalLoad.apply(loader, args); };
const { createAiResumeFeedback, AiNotResumeError } = require("../src/lib/ai/resume-feedback") as typeof import("../src/lib/ai/resume-feedback");

test("AI feedback rejects a document identified as not a resume", async () => {
  const response = { is_resume: false, overall_assessment: { feedback: "Not a resume", evidence: "Invoice" }, strengths: [], priority_improvements: [], suggested_rewrites: [] };
  await assert.rejects(createAiResumeFeedback({ rawText: "Invoice", deterministicSuggestions: [] }, { retries: 0, transport: async () => JSON.stringify(response) }), AiNotResumeError);
});
