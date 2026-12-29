import assert from "node:assert/strict";
import test from "node:test";
import { isEligibleResume } from "../src/lib/resume/eligibility";

test("allows explicit confirmation only for an ambiguous uploaded document", () => {
  const gate = { accepted: true, detection_score: 45, source: "confirmed", user_confirmed: true };
  assert.equal(isEligibleResume("Resume text", { document_gate: gate }), true);
  assert.equal(isEligibleResume("Resume text", { document_gate: { ...gate, detection_score: 20 } }), false);
  assert.equal(isEligibleResume("Resume text", { document_gate: { ...gate, user_confirmed: false } }), false);
});

test("refuses malformed and rejected gate records", () => {
  assert.equal(isEligibleResume("Resume text", { document_gate: { accepted: false, detection_score: 99, source: "heuristic" } }), false);
  assert.equal(isEligibleResume("Resume text", { document_gate: { accepted: true, detection_score: 200, source: "heuristic" } }), false);
});
