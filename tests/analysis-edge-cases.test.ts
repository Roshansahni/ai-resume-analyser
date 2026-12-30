import assert from "node:assert/strict";
import test from "node:test";

import { analyseResume, calculateAtsScore, findSkills, matchResumeToJob } from "../src/lib/analysis/resume-engine";

test("matches symbol-heavy technical skills without regex or word-boundary false positives", () => {
  const result = matchResumeToJob("Built software in C++, C#, .NET, Node.js, Python and SQL.", "Need c++, C#, .net, node.js, PYTHON and sql.");
  for (const skill of ["c++", "c#", ".net", "node.js", "python", "sql"]) assert.ok(result.matchedSkills.includes(skill), skill);
  assert.equal(result.matchScore, 100);
  assert.deepEqual(findSkills("JavaScript nodeXjs c++++ c## .network"), ["javascript"]);
  assert.deepEqual(findSkills("Java"), ["java"]);
});

test("empty and irrelevant job descriptions do not pretend a match was found", () => {
  for (const job of ["", "!!! ###", "a role with no recognized tools"]) {
    const result = matchResumeToJob("Python SQL", job);
    assert.equal(result.matchScore, 0);
    assert.deepEqual(result.matchedSkills, []);
    assert.match(result.recommendations[0], /no .*skills.*detect/i);
  }
});

test("long descriptions produce deterministic, deduplicated skills without stopwords", () => {
  const description = "The role needs Python, SQL and C++. ".repeat(2000);
  const first = matchResumeToJob("Experience: python, sql, c++", description);
  const second = matchResumeToJob("Experience: python, sql, c++", description);
  assert.deepEqual(first, second);
  assert.equal(first.matchScore, 100);
  assert.deepEqual(first.matchedSkills, [...new Set(first.matchedSkills)]);
  assert.deepEqual(findSkills("the and a the python PYTHON SQL"), ["python", "sql"]);
});

test("all score fields remain finite and bounded, including non-finite inputs", () => {
  assert.equal(calculateAtsScore({ keyword: NaN, skill: Infinity, experience: -Infinity, education: 0, projects: 0, formatting: 0 }), 0);
  const first = analyseResume("Experience\nPython SQL\nEducation\nExample University\nProjects\nBuilt an app.");
  const second = analyseResume("Experience\nPython SQL\nEducation\nExample University\nProjects\nBuilt an app.");
  assert.deepEqual(first, second);
  for (const value of [first.atsScore, first.keywordScore, first.skillScore, first.experienceScore, first.educationScore, first.formattingScore, first.projectScore]) assert.ok(Number.isFinite(value) && value >= 0 && value <= 100);
  assert.ok(first.analysisJson.detectedSkills.includes("python"));
  assert.ok(first.analysisJson.detectedSkills.includes("sql"));
});
