import assert from "node:assert/strict";
import test from "node:test";
import { extractResumeDetails } from "../src/lib/analysis/resume-sections";

test("extracts present resume sections and flags weak bullets without inventing achievements", () => {
  const details = extractResumeDetails("Avery\navery@example.com\n+1 415 555 1234\nSummary\nAnalyst\nExperience\nResponsible for customer reports\nEducation\nExample University\nSkills\nExcel");
  assert.equal(details.contact.email, "avery@example.com");
  assert.deepEqual(details.sections.experience, ["Responsible for customer reports"]);
  assert.equal(details.weakBullets.length, 1);
  assert.match(details.weakBullets[0].suggestion, /truthful/i);
  assert.match(details.atsWarnings.join(" "), /cannot be reliably assessed/i);
});

test("reports missing contact rather than fabricating it", () => {
  const details = extractResumeDetails("Projects\nDesigned an interface\nSkills\nReact");
  assert.equal(details.contact.email, null);
  assert.match(details.atsWarnings.join(" "), /email address/i);
});
