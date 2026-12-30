import assert from "node:assert/strict";
import test from "node:test";
import { jsPDF } from "jspdf";

import { validateNewResumeUpload } from "../src/lib/resume/file-validation";
import { extractResumeText, ResumeContentValidationError, validateResumeFileContent } from "../src/lib/resume/extract-text";

test("accepts a generic browser MIME for PDFs while retaining content validation", () => {
  assert.equal(validateNewResumeUpload("Resume.PDF", 32, "application/octet-stream"), null);
  assert.equal(validateNewResumeUpload("Resume.DOCX", 32, "application/octet-stream"), null);
  assert.match(validateNewResumeUpload("Resume.PDF", 32, "image/png") ?? "", /does not match/i);
  assert.throws(() => validateResumeFileContent("pdf", Buffer.from("not a PDF")), ResumeContentValidationError);
});

test("explains how to replace a legacy DOC file", () => {
  assert.match(validateNewResumeUpload("resume.doc", 32, "application/msword") ?? "", /legacy DOC.*PDF or DOCX/i);
});

test("explains how to use a password-protected PDF", async () => {
  const pdf = new jsPDF({ encryption: { userPassword: "fixture-pass", ownerPassword: "fixture-owner", userPermissions: ["print"] } });
  pdf.text("Synthetic resume text for testing.", 20, 20);
  const buffer = Buffer.from(pdf.output("arraybuffer"));
  validateResumeFileContent("pdf", buffer);
  await assert.rejects(() => extractResumeText("pdf", buffer), /password-protected.*remove.*PDF or DOCX/i);
});
