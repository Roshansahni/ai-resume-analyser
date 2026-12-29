import assert from "node:assert/strict";
import test from "node:test";

import { decideResumeUpload, detectResume, type ResumeClassification } from "../src/lib/resume/classification";
import { extractResumeText, validateResumeFileContent } from "../src/lib/resume/extract-text";
import { NEW_RESUME_UPLOAD_ACCEPT, validateNewResumeUpload } from "../src/lib/resume/file-validation";

const fullResume = [
  "Experience", "Education", "Skills", "Projects", "Summary", "Certifications",
  "avery@example.com", "+1 (415) 555-1234", "https://github.com/avery",
  "2020 - 2022", "Jan 2023 - Present", "- Led work", "- Built tools", "- Improved processes",
  Array(150).fill("experience").join(" "),
].join("\n");

const ai = (is_resume: boolean, confidence: number, document_type = is_resume ? "resume" : "invoice"): ResumeClassification =>
  ({ is_resume, confidence, document_type, reason: "Example classification." });

test("local detector applies the requested signals and caps headings at four", () => {
  const detection = detectResume(fullResume);
  assert.equal(detection.score, 100);
  assert.equal(detection.signals.filter((signal) => signal.endsWith("heading")).length, 4);
  assert.ok(detection.signals.includes("Email address"));
  assert.ok(detection.signals.includes("Two or more date ranges"));
  assert.ok(detection.signals.includes("Three or more bullet points"));
  assert.deepEqual(detection.negative_signals, []);
});

test("local detector penalizes non-resume markers once each and ignores inline headings", () => {
  assert.equal(detectResume("experience education skills projects").score, 0);
  const document = detectResume(`${fullResume}\nINVOICE\namount due\nbill to`);
  assert.equal(document.score, 55);
  assert.deepEqual(document.negative_signals, ["invoice", "amount due", "bill to"]);
});

test("low and high scores never invoke the AI classifier", async () => {
  const noAi = async () => { throw new Error("Should not call AI"); };
  const invoice = detectResume("INVOICE\nAmount due: 120\nBill to: client\nTerms and conditions apply.");
  assert.equal((await decideResumeUpload(invoice, noAi, true)).status, "rejected");
  assert.equal((await decideResumeUpload(detectResume(fullResume), noAi)).status, "accepted");
});

test("invoices, research abstracts and certificates are rejected without an AI call", async () => {
  const samples = [
    "INVOICE\nBill to: customer\nAmount due: 120\nTerms and conditions apply.",
    "Research paper\nAbstract\nThis study presents evidence from a controlled experiment.",
    "Certificate\nThis is to certify that a student has completed the training programme.",
  ];
  for (const text of samples) {
    const decision = await decideResumeUpload(detectResume(text), async () => { throw new Error("AI must not run"); });
    assert.equal(decision.status, "rejected");
    assert.equal(decision.source, "heuristic");
  }
});

test("ambiguous documents use AI, and explicit confirmation cannot override a confident rejection", async () => {
  const detection = { score: 45, signals: [], negative_signals: [] };
  assert.deepEqual(await decideResumeUpload(detection, async () => ai(true, .9)), { status: "accepted", source: "ai", documentType: "resume", userConfirmed: false });
  assert.deepEqual(await decideResumeUpload(detection, async () => ai(false, .9), true), { status: "rejected", source: "ai", documentType: "invoice", userConfirmed: false });
  assert.equal((await decideResumeUpload(detection, async () => ai(true, .6))).status, "confirmation");
  assert.deepEqual(await decideResumeUpload(detection, async () => { throw new Error("unavailable"); }, true), { status: "accepted", source: "confirmed", documentType: null, userConfirmed: true });
  assert.equal((await decideResumeUpload(detection, async () => ({ ...ai(true, .9), confidence: NaN }))).status, "confirmation");
});

test("new uploads accept only PDF and DOCX, under 5 MB", () => {
  assert.equal(validateNewResumeUpload("resume.pdf", 100, "application/pdf"), null);
  assert.equal(validateNewResumeUpload("resume.docx", 100, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), null);
  assert.match(validateNewResumeUpload("resume.txt", 100, "text/plain") ?? "", /PDF or DOCX/);
  assert.match(validateNewResumeUpload("resume.pdf", 5 * 1024 * 1024 + 1, "application/pdf") ?? "", /5 MB/);
  assert.match(validateNewResumeUpload("resume.pdf", 100, "image/png") ?? "", /does not match/);
  assert.doesNotMatch(NEW_RESUME_UPLOAD_ACCEPT, /\.txt/);
});

function makeSixPagePdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${Array.from({ length: 6 }, (_, i) => `${i + 3} 0 R`).join(" ")}] /Count 6 >>`,
    ...Array.from({ length: 6 }, () => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 9 0 R >>"),
    "<< /Length 0 >>\nstream\n\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  return Buffer.from(`${pdf}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}

test("rejects PDFs over five pages before extraction", async () => {
  const buffer = makeSixPagePdf();
  validateResumeFileContent("pdf", buffer);
  await assert.rejects(() => extractResumeText("pdf", buffer), /5-page limit/);
});
