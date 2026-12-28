import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { classifyResume, parseResumeClassification } from "../src/lib/resume/classification";

test("classifies representative synthetic document fixtures deterministically", () => {
  for (const [name, expected] of [
    ["student-resume.txt", true], ["engineer-resume.txt", true],
    ["career-changer-resume.txt", true], ["syllabus.txt", false],
    ["textbook.txt", false], ["invoice.txt", false], ["article.txt", false],
  ] as const) {
    const text = readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
    const result = classifyResume(text);
    assert.equal(result.is_resume, expected, name);
    for (let run = 0; run < 4; run += 1) assert.deepEqual(classifyResume(text), result, name);
  }
});

test("accepts student and career-change resumes without employment", () => {
  for (const text of [
    "Avery Student | avery@example.com\nEducation: BSc Computer Science\nSkills: Python and SQL\nProjects: Built a web application for a university club.",
    "Career Profile\nEducation: Bachelor of Arts\nSkills: communication and analytics\nProjects: Built a community outreach programme and measured its impact.",
  ]) assert.equal(classifyResume(text).is_resume, true);
});

test("rejects invoices, syllabi, news articles and unrelated text", () => {
  const samples = [
    "Invoice number 1234. Bill to Avery. Amount due 400. Skills and projects are services offered.",
    "Course syllabus: learning outcomes for the semester. Course code 101, credits 4. Skills and projects are assessed.",
    "News article published on Monday by a reporter. Read more and subscribe to related articles.",
    "A grocery list with tomatoes, carrots, rice, milk, and bread for dinner.",
  ];
  for (const text of samples) assert.equal(classifyResume(text).is_resume, false);
});

test("supports a stricter threshold and rejects malformed model results", () => {
  const text = "Resume: Skills in Python, SQL, and React. Education: Bachelor degree in Computer Science.";
  assert.equal(classifyResume(text, 0.95).is_resume, false);
  const valid = { is_resume: true, confidence: 0.9, document_type: "resume", reason: "Resume sections are present." };
  assert.deepEqual(parseResumeClassification(valid), valid);
  for (const invalid of [null, {}, { ...valid, confidence: 2 }, { ...valid, is_resume: "yes" }, { ...valid, extra: "data" }]) {
    assert.throws(() => parseResumeClassification(invalid));
  }
});
