import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

// Next supplies this marker at build time; the Node test runner does not.
const require = createRequire(import.meta.url);
const loader = require("node:module") as { _load: (...args: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = function (...args: unknown[]) {
  return args[0] === "server-only" ? {} : originalLoad.apply(loader, args);
};

const { createAiResumeFeedback } = require("../src/lib/ai/resume-feedback") as typeof import("../src/lib/ai/resume-feedback");
const input = { rawText: "Experience: Built a React dashboard for 250 users.", deterministicSuggestions: [] };
const valid = {
  overall_assessment: { feedback: "Demonstrates development experience.", evidence: "Built a React dashboard for 250 users." },
  strengths: [{ feedback: "The impact is quantified.", evidence: "250 users" }],
  priority_improvements: [],
  suggested_rewrites: [],
};

test("formats schema-validated feedback with evidence from the resume", async () => {
  const output = await createAiResumeFeedback(input, { transport: async () => JSON.stringify(valid), retries: 0 });
  assert.match(output, /## Strongest points/);
  assert.match(output, /250 users/);
});

test("retries malformed JSON and rejects unsupported quotations", async () => {
  let calls = 0;
  let retryInstructions = "";
  const result = await createAiResumeFeedback(input, {
    retries: 1,
    transport: async ({ instructions }) => {
      if (++calls === 1) return "not JSON";
      retryInstructions = instructions;
      return JSON.stringify(valid);
    },
  });
  assert.equal(calls, 2);
  assert.match(retryInstructions, /invalid JSON/);
  assert.doesNotMatch(retryInstructions, /not JSON/);
  assert.match(result, /development experience/);
  await assert.rejects(createAiResumeFeedback(input, {
    retries: 0,
    transport: async () => JSON.stringify({ ...valid, overall_assessment: { feedback: "Wrong", evidence: "Never present" } }),
  }), /could not be generated/);
});

test("times out an unresponsive AI request", async () => {
  await assert.rejects(createAiResumeFeedback(input, {
    retries: 0,
    timeoutMs: 10,
    transport: async () => new Promise(() => {}),
  }), /could not be generated/);
});
