import { createRequire } from "node:module";

import type { ResumeFileType } from "@/lib/resume/file-validation";
import { RESUME_UPLOAD_CONFIG } from "@/lib/config/resume";
import { RESUME_DETECTION_CONFIG } from "@/lib/resume/detection-config";

// The CommonJS entry points avoid an ESM loader hang observed with Node 26
// while keeping the same parsers in the production application.
const require = createRequire(import.meta.url);
const AdmZip = require("adm-zip") as typeof import("adm-zip");
const { load } = require("cheerio") as typeof import("cheerio");
const mammoth = require("mammoth") as typeof import("mammoth");
const parseRtf = require("rtf-parser") as typeof import("rtf-parser").default;
const WordExtractor = require("word-extractor") as typeof import("word-extractor").default;
const { extractText, getDocumentProxy } = require("unpdf") as typeof import("unpdf");

const MAX_ARCHIVE_UNCOMPRESSED_BYTES = 15 * 1024 * 1024;

export class ResumeExtractionError extends Error {}
export class ResumeContentValidationError extends Error {}

function cleanText(value: string) {
  return value
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeText(buffer: Buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))) {
    return new TextDecoder("utf-8").decode(buffer.subarray(3));
  }
  if (buffer.subarray(0, 2).equals(Buffer.from([0xff, 0xfe]))) {
    return new TextDecoder("utf-16le").decode(buffer.subarray(2));
  }
  if (buffer.subarray(0, 2).equals(Buffer.from([0xfe, 0xff]))) {
    const copy = Buffer.from(buffer.subarray(2));
    for (let index = 0; index + 1 < copy.length; index += 2) {
      [copy[index], copy[index + 1]] = [copy[index + 1], copy[index]];
    }
    return new TextDecoder("utf-16le").decode(copy);
  }
  return new TextDecoder("utf-8").decode(buffer);
}

function isTextLike(buffer: Buffer) {
  if (buffer.includes(0) && !buffer.subarray(0, 2).equals(Buffer.from([0xff, 0xfe])) && !buffer.subarray(0, 2).equals(Buffer.from([0xfe, 0xff]))) return false;
  const text = decodeText(buffer);
  if (!text.trim()) return false;
  const printable = [...text].filter((character) => {
    const code = character.charCodeAt(0);
    return code >= 32 || character === "\n" || character === "\r" || character === "\t";
  }).length;
  return printable / Math.max(text.length, 1) > 0.9;
}

function isZip(buffer: Buffer) {
  const signature = buffer.subarray(0, 4).toString("hex");
  return ["504b0304", "504b0506", "504b0708"].includes(signature);
}

function readSafeZip(buffer: Buffer, requiredEntry: string) {
  if (!isZip(buffer)) return null;

  try {
    const zip = new AdmZip(buffer);
    const entries = zip.getEntries();
    let uncompressedSize = 0;

    for (const entry of entries) {
      if (
        entry.entryName.startsWith("/") ||
        entry.entryName.split("/").includes("..") ||
        (entry.header.flags & 0x1) !== 0
      ) {
        return null;
      }
      uncompressedSize += entry.header.size;
      if (uncompressedSize > MAX_ARCHIVE_UNCOMPRESSED_BYTES) return null;
    }

    // The declared sizes can be forged. adm-zip limits each deflate operation
    // to the declared size; verify the actual output before a later parser
    // (which may decompress without a cap) sees the archive.
    for (const entry of entries) {
      if (!entry.isDirectory && entry.getData().length !== entry.header.size) return null;
    }

    return zip.getEntry(requiredEntry) ? zip : null;
  } catch {
    return null;
  }
}

export function validateResumeFileContent(fileType: ResumeFileType, buffer: Buffer) {
  const startsWith = (value: string) =>
    buffer.subarray(0, value.length).toString("ascii") === value;
  const trimmedText = () => decodeText(buffer).trimStart();

  switch (fileType) {
    case "pdf":
      if (!startsWith("%PDF-")) throw new ResumeContentValidationError("This file is not a valid PDF document.");
      return;
    case "doc":
      if (!buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) {
        throw new ResumeContentValidationError("This file is not a valid legacy Word DOC document.");
      }
      return;
    case "docx":
      if (!readSafeZip(buffer, "word/document.xml")) {
        throw new ResumeContentValidationError("This file is not a valid DOCX document.");
      }
      return;
    case "odt": {
      const zip = readSafeZip(buffer, "content.xml");
      if (!zip || zip.readAsText("mimetype") !== "application/vnd.oasis.opendocument.text") {
        throw new ResumeContentValidationError("This file is not a valid OpenDocument Text (ODT) file.");
      }
      return;
    }
    case "rtf":
      if (!trimmedText().startsWith("{\\rtf")) {
        throw new ResumeContentValidationError("This file is not a valid RTF document.");
      }
      return;
    case "html":
      if (!isTextLike(buffer) || !/<(?:!doctype|html|head|body|main|section|article|div|p|h[1-6]|table)\b/i.test(trimmedText())) {
        throw new ResumeContentValidationError("This file is not a valid HTML document.");
      }
      return;
    case "txt":
    case "md":
      if (!isTextLike(buffer)) {
        throw new ResumeContentValidationError("This file does not contain readable text.");
      }
  }
}

function extractRtfText(value: string) {
  return new Promise<string>((resolve, reject) => {
    parseRtf.string(value, (error, document) => {
      if (error) {
        reject(error);
        return;
      }
      const textFromNode = (node: { value?: string; content?: unknown[] }): string => {
        if (typeof node.value === "string") return node.value;
        if (!Array.isArray(node.content)) return "";
        return node.content
          .map((child) => textFromNode(child as { value?: string; content?: unknown[] }))
          .join("");
      };
      resolve(document.content.map((node) => textFromNode(node)).join("\n"));
    });
  });
}

function extractHtmlText(value: string) {
  const document = load(value);
  document("script, style, noscript, template, iframe, object, embed").remove();
  document("br").replaceWith("\n");
  document("p, div, li, tr, h1, h2, h3, h4, h5, h6").each((_, element) => {
    document(element).append("\n");
  });
  return document.root().text();
}

function extractOdtText(buffer: Buffer) {
  const zip = readSafeZip(buffer, "content.xml");
  if (!zip) throw new Error("Invalid ODT archive");
  const xml = zip.readAsText("content.xml");
  const withLineBreaks = xml
    .replace(/<text:(?:p|h)\b[^>]*>/g, "\n")
    .replace(/<text:line-break\s*\/?\s*>/g, "\n")
    .replace(/<text:tab\s*\/?\s*>/g, " ");
  return load(withLineBreaks, { xmlMode: true }).root().text();
}

// Mammoth extracts the body and tables, but omits contact information in
// referenced Word headers and footers. Read only internal, referenced parts
// from the same size-checked archive; never follow external relationships.
function extractDocxHeaderFooterText(buffer: Buffer) {
  const zip = readSafeZip(buffer, "word/document.xml");
  if (!zip || !zip.getEntry("word/_rels/document.xml.rels")) return "";

  const doc = load(zip.readAsText("word/document.xml"), { xmlMode: true });
  const references = new Map<string, "header" | "footer">();
  doc("w\\:headerReference, w\\:footerReference").each((_, element) => {
    const id = doc(element).attr("r:id");
    if (id) references.set(id, element.name.endsWith("headerReference") ? "header" : "footer");
  });

  const rels = load(zip.readAsText("word/_rels/document.xml.rels"), { xmlMode: true });
  const entries = new Set<string>();
  rels("Relationship").each((_, element) => {
    const relationship = rels(element);
    const id = relationship.attr("Id") ?? "";
    const kind = references.get(id);
    const type = relationship.attr("Type") ?? "";
    const target = relationship.attr("Target") ?? "";
    if (!kind || !type.endsWith(`/relationships/${kind}`) || relationship.attr("TargetMode") === "External") return;
    // Header and footer parts are local files in word/. Reject path tricks and
    // unrecognised paths rather than resolving outside that directory.
    const relative = target.startsWith("/word/") ? target.slice(6) : target;
    if (!/^[A-Za-z0-9_.-]+\.xml$/i.test(relative) || relative.startsWith(".")) return;
    const path = `word/${relative}`;
    if (zip.getEntry(path)) entries.add(path);
  });

  return [...entries].map((entry) => {
    const part = load(zip.readAsText(entry), { xmlMode: true });
    part("w\\:tab").replaceWith(" ");
    part("w\\:br, w\\:cr").replaceWith("\n");
    return part("w\\:p").toArray().map((paragraph) => part(paragraph).text()).join("\n");
  }).join("\n");
}

export async function extractResumeDocument(fileType: ResumeFileType, buffer: Buffer) {
  try {
    let extractedText = "";
    let pages: number | null = null;
    let emptyPages: number | null = null;

    switch (fileType) {
      case "pdf": {
        const pdf = await getDocumentProxy(new Uint8Array(buffer));
        try {
          pages = pdf.numPages;
          if (pages > RESUME_DETECTION_CONFIG.maxPdfPages) {
            throw new ResumeExtractionError(`This PDF exceeds the ${RESUME_DETECTION_CONFIG.maxPdfPages}-page limit.`);
          }
          const result = await extractText(pdf, { mergePages: false });
          emptyPages = result.text.filter((page) => !page.trim()).length;
          extractedText = result.text.join("\n\n");
        } finally {
          await pdf.loadingTask.destroy();
        }
        break;
      }
      case "docx":
        extractedText = [extractDocxHeaderFooterText(buffer), (await mammoth.extractRawText({ buffer })).value].filter(Boolean).join("\n\n");
        break;
      case "doc": {
        const document = await new WordExtractor().extract(buffer);
        extractedText = document.getBody();
        break;
      }
      case "txt":
      case "md":
        extractedText = decodeText(buffer);
        break;
      case "rtf":
        extractedText = await extractRtfText(decodeText(buffer));
        break;
      case "html":
        extractedText = extractHtmlText(decodeText(buffer));
        break;
      case "odt":
        extractedText = extractOdtText(buffer);
        break;
    }

    const rawText = cleanText(extractedText);
    if (rawText.length > RESUME_UPLOAD_CONFIG.maximumExtractedCharacters) {
      throw new ResumeExtractionError("This document contains too much text to process safely. Please upload a shorter resume.");
    }
    if (rawText.length < RESUME_UPLOAD_CONFIG.minimumTextCharacters) {
      if (fileType === "pdf") {
        throw new ResumeExtractionError(
          "This PDF appears to be scanned or image-only. OCR is required before it can be analysed.",
        );
      }
      throw new ResumeExtractionError(
        "We could not extract enough readable text from this document. It may be empty, damaged, or password-protected.",
      );
    }

    return { rawText, metrics: { characters: rawText.length, words: rawText.split(/\s+/).filter(Boolean).length, pages, emptyPageRatio: pages && emptyPages !== null ? emptyPages / pages : null } };
  } catch (error) {
    if (error instanceof ResumeExtractionError) throw error;
    if (fileType === "pdf" && error instanceof Error && error.name === "PasswordException") {
      throw new ResumeExtractionError("This PDF is password-protected. Remove the password and upload a PDF or DOCX.");
    }
    console.error("Resume text extraction failed", { fileType, error: error instanceof Error ? error.name : "unknown" });
    throw new ResumeExtractionError(
      "This document could not be read. It may be damaged, password-protected, or unsupported.",
    );
  }
}

export async function extractResumeText(fileType: ResumeFileType, buffer: Buffer) {
  return (await extractResumeDocument(fileType, buffer)).rawText;
}
