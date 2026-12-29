import assert from "node:assert/strict";
import test from "node:test";
import { jsPDF } from "jspdf";
import { decideResumeUpload, detectResume } from "../src/lib/resume/classification";
import { extractResumeText, validateResumeFileContent } from "../src/lib/resume/extract-text";

function documentPdf(lines: string[]): Buffer {
  const pdf = new jsPDF();
  pdf.text(lines, 20, 20);
  return Buffer.from(pdf.output("arraybuffer"));
}

test("PDF fixtures pass through extraction before resume detection", async () => {
  const samples = [
    { name: "resume", expected: "accepted", lines: ["Experience", "Engineer, 2020 - 2022", "Education", "University", "Skills", "TypeScript and SQL", "Projects", "Built a reporting service", "person@example.com"] },
    { name: "invoice", expected: "rejected", lines: ["INVOICE", "Bill to: Example Company", "Amount due: 120 dollars", "Terms and conditions apply."] },
    { name: "research paper", expected: "rejected", lines: ["Research Paper", "Abstract", "This research studies the outcomes of a controlled experiment."] },
    { name: "certificate", expected: "rejected", lines: ["Certificate of completion", "This is to certify that the student completed the training program."] },
  ];
  for (const sample of samples) {
    const pdf = documentPdf(sample.lines);
    validateResumeFileContent("pdf", pdf);
    const text = await extractResumeText("pdf", pdf);
    const result = await decideResumeUpload(detectResume(text), async () => { throw new Error("This fixture should not call AI"); });
    assert.equal(result.status, sample.expected, sample.name);
  }
});

test("a PDF with only an image needs OCR", async () => {
  const pdf = new jsPDF();
  // A tiny generated image represents a page with no text layer.
  pdf.addImage({ imageData: { data: new Uint8ClampedArray([255, 255, 255, 255]), width: 1, height: 1 }, format: "RGBA", x: 20, y: 20, width: 40, height: 40 });
  const bytes = Buffer.from(pdf.output("arraybuffer"));
  validateResumeFileContent("pdf", bytes);
  await assert.rejects(() => extractResumeText("pdf", bytes), /OCR is required/);
});
