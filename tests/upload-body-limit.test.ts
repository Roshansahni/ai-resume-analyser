import assert from "node:assert/strict";
import test from "node:test";
import AdmZip from "adm-zip";
import { InvalidUploadBodyError, readUploadForm, UploadBodyTooLargeError } from "../src/lib/resume/read-upload-form";
import { validateResumeFileContent } from "../src/lib/resume/extract-text";

test("accepts multipart data that stays within the request limit", async () => {
  const form = new FormData();
  form.set("file", new File(["document text"], "resume.pdf", { type: "application/pdf" }));
  const parsed = await readUploadForm(new Request("http://localhost/upload", { method: "POST", body: form }), 1024);
  assert.equal((parsed.get("file") as File).name, "resume.pdf");
});

test("rejects an oversized body even without Content-Length", async () => {
  const form = new FormData();
  form.set("file", new File(["x".repeat(2048)], "resume.pdf", { type: "application/pdf" }));
  const request = new Request("http://localhost/upload", { method: "POST", body: form });
  assert.equal(request.headers.get("content-length"), null);
  await assert.rejects(() => readUploadForm(request, 1024), UploadBodyTooLargeError);
});

test("rejects malformed multipart bodies without exposing parser details", async () => {
  const request = new Request("http://localhost/upload", { method: "POST", body: "not multipart" });
  await assert.rejects(() => readUploadForm(request, 1024), InvalidUploadBodyError);
});

test("rejects DOCX entries with forged uncompressed sizes before extraction", () => {
  const zip = new AdmZip();
  zip.addFile("word/document.xml", Buffer.alloc(200_000, "x"));
  const archive = zip.toBuffer();
  const centralDirectory = archive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  assert.ok(centralDirectory >= 0);
  archive.writeUInt32LE(4, centralDirectory + 24);
  assert.throws(() => validateResumeFileContent("docx", archive), /valid DOCX/);
});
