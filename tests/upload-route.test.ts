import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import AdmZip from "adm-zip";
import { jsPDF } from "jspdf";

// Import the actual route while replacing external services with synthetic,
// in-memory fixtures. No request can reach Supabase or a paid AI provider.
const require = createRequire(import.meta.url);
const loader = require("node:module") as { _load: (...args: unknown[]) => unknown };
const originalLoad = loader._load;
let activeUser: string | null = null;
let storedRows: Record<string, unknown>[] = [];
let failInsert = false;
let aiCalls = 0;

class FixtureClassifierError extends Error {}

loader._load = function (...args: unknown[]) {
  if (args[0] === "server-only") return {};
  if (args[0] === "@/lib/supabase/server") {
    return { createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: activeUser ? { id: activeUser } : null } }) },
      from: (table: string) => {
        assert.equal(table, "resumes");
        return { insert: (row: Record<string, unknown>) => ({ select: () => ({ single: async () => {
          if (failInsert) return { data: null, error: { code: "fixture-error" } };
          storedRows.push(row);
          return { data: { id: `fixture-${storedRows.length}`, file_name: row.file_name }, error: null };
        } }) }) };
      },
    }) };
  }
  if (args[0] === "@/lib/ai/resume-classifier") {
    return { ResumeClassifierError: FixtureClassifierError, classifyResumeWithAi: async () => { aiCalls += 1; throw new Error("Unexpected external classifier call"); } };
  }
  return originalLoad.apply(loader, args);
};

const { POST } = require("../src/app/api/resumes/upload/route") as typeof import("../src/app/api/resumes/upload/route");

const resumeLines = ["Experience", "Synthetic engineer 2020 - 2022", "Education", "Example University", "Skills", "Python SQL TypeScript", "Projects", "Synthetic project", "candidate@example.test"];

function resumePdf() {
  const doc = new jsPDF();
  doc.text(resumeLines, 20, 20);
  doc.addPage();
  doc.text("Additional synthetic experience and projects.", 20, 20);
  return Buffer.from(doc.output("arraybuffer"));
}

function resumeDocx() {
  const zip = new AdmZip();
  const paragraphs = resumeLines.map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join("");
  zip.addFile("[Content_Types].xml", Buffer.from("<Types />"));
  zip.addFile("word/document.xml", Buffer.from(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${paragraphs}<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Table skill: Python</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:sectPr><w:headerReference w:type="default" r:id="rIdHeader"/><w:footerReference w:type="default" r:id="rIdFooter"/><w:headerReference w:type="first" r:id="rIdExternal"/></w:sectPr></w:body></w:document>`));
  zip.addFile("word/_rels/document.xml.rels", Buffer.from('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdHeader" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rIdExternal" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="external.xml" TargetMode="External"/></Relationships>'));
  zip.addFile("word/header1.xml", Buffer.from('<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Header: synthetic candidate</w:t></w:r></w:p></w:hdr>'));
  zip.addFile("word/footer1.xml", Buffer.from('<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Footer: synthetic candidate</w:t></w:r></w:p></w:ftr>'));
  zip.addFile("word/external.xml", Buffer.from('<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Ignored external part</w:t></w:r></w:p></w:hdr>'));
  return zip.toBuffer();
}

function requestWithFile(name: string, bytes: Buffer, type: string) {
  const form = new FormData();
  form.append("file", new File([Uint8Array.from(bytes)], name, { type }));
  return new Request("http://example.test/api/resumes/upload", { method: "POST", body: form });
}

test("real upload route accepts repeated PDFs and then DOCX in one synthetic session", async () => {
  activeUser = "fixture-repeated";
  storedRows = [];
  failInsert = false;
  aiCalls = 0;
  for (const [name, bytes, type] of [
    ["resume.PDF", resumePdf(), "application/octet-stream"],
    ["resume.PDF", resumePdf(), "application/pdf"],
    ["resume.docx", resumeDocx(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ] as const) {
    const response = await POST(requestWithFile(name, bytes, type));
    assert.equal(response.status, 201, `${name}: ${JSON.stringify(await response.clone().json())}`);
  }
  assert.equal(storedRows.length, 3);
  assert.equal(new Set(storedRows.map((row) => row.file_url)).size, 3);
  assert.ok(storedRows.every((row) => typeof row.file_url === "string" && row.file_url.startsWith("extracted-only:")));
  assert.match(String(storedRows[2].raw_text), /Table skill: Python/);
  assert.match(String(storedRows[2].raw_text), /Header: synthetic candidate/);
  assert.match(String(storedRows[2].raw_text), /Footer: synthetic candidate/);
  assert.doesNotMatch(String(storedRows[2].raw_text), /Ignored external part/);
  assert.equal(aiCalls, 0);
});

test("real upload route rejects invalid, corrupt, empty, oversized, and legacy files clearly", async () => {
  activeUser = "fixture-invalid";
  storedRows = [];
  const cases = [
    { name: "old.doc", bytes: Buffer.from("synthetic"), type: "application/msword", status: 400, message: /legacy DOC.*PDF or DOCX/i },
    { name: "invalid.pdf", bytes: Buffer.from("not a PDF"), type: "application/pdf", status: 400, message: /not a valid PDF/i },
    { name: "empty.pdf", bytes: Buffer.alloc(0), type: "application/pdf", status: 400, message: /empty/i },
    { name: "large.pdf", bytes: Buffer.alloc(5 * 1024 * 1024 + 1), type: "application/pdf", status: 400, message: /5 MB/i },
    { name: "image.pdf", bytes: Buffer.from("not a PDF"), type: "image/png", status: 400, message: /does not match/i },
  ];
  for (const item of cases) {
    const response = await POST(requestWithFile(item.name, item.bytes, item.type));
    const body = await response.json() as { message: string };
    assert.equal(response.status, item.status, item.name);
    assert.match(body.message, item.message, item.name);
  }
  assert.equal(storedRows.length, 0);
});

test("real upload route explains image-only and password-protected PDFs", async () => {
  activeUser = "fixture-unreadable";
  storedRows = [];
  const scanned = new jsPDF();
  scanned.addImage({ imageData: { data: new Uint8ClampedArray([255, 255, 255, 255]), width: 1, height: 1 }, format: "RGBA", x: 20, y: 20, width: 40, height: 40 });
  const protectedPdf = new jsPDF({ encryption: { userPassword: "synthetic-pass", ownerPassword: "synthetic-owner", userPermissions: ["print"] } });
  protectedPdf.text("Synthetic document", 20, 20);
  for (const item of [
    { name: "scan.pdf", pdf: scanned, message: /scanned image.*text-based PDF or DOCX/i },
    { name: "protected.pdf", pdf: protectedPdf, message: /password-protected.*remove.*PDF or DOCX/i },
  ]) {
    const response = await POST(requestWithFile(item.name, Buffer.from(item.pdf.output("arraybuffer")), "application/pdf"));
    assert.equal(response.status, 422, item.name);
    assert.match((await response.json() as { message: string }).message, item.message);
  }
  assert.equal(storedRows.length, 0);
});

test("real upload route requires authentication and handles storage failure without leaking details", async () => {
  activeUser = null;
  const unauthenticated = await POST(requestWithFile("resume.pdf", resumePdf(), "application/pdf"));
  assert.equal(unauthenticated.status, 401);

  activeUser = "fixture-db-error";
  failInsert = true;
  const previousError = console.error;
  const logs: unknown[][] = [];
  console.error = (...args: unknown[]) => { logs.push(args); };
  try {
    const response = await POST(requestWithFile("resume.pdf", resumePdf(), "application/pdf"));
    assert.equal(response.status, 500);
    const body = await response.text();
    assert.match(body, /record could not be created/i);
    assert.doesNotMatch(body + JSON.stringify(logs), /candidate@example\.test|Synthetic engineer|stack/i);
  } finally {
    console.error = previousError;
    failInsert = false;
  }
});
