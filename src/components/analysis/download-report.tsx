"use client";

import { FileDown, LoaderCircle } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export type DownloadReportData = {
  filename: string;
  overall: number;
  categoryScores: Array<{ label: string; value: number }>;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  atsWarnings: string[];
  matchScore?: number | null;
  matchedSkills?: string[];
  missingSkills?: string[];
};

/** Use conservative text substitutions supported by the PDF's built-in font. */
function printableText(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\r\n?/g, "\n");
}

function scoreText(value: number) {
  return Number.isFinite(value) ? `${Math.max(0, Math.min(100, Math.round(value)))}/100` : "Not available";
}

/** Create a PDF locally in the browser; no report contents are sent to a server. */
export async function createReportPdf(report: DownloadReportData) {
  const fields = [
    report.filename,
    ...report.categoryScores.map((item) => item.label),
    ...report.strengths,
    ...report.weaknesses,
    ...report.suggestions,
    ...report.atsWarnings,
    ...(report.matchedSkills ?? []),
    ...(report.missingSkills ?? []),
  ].map(printableText);

  // The built-in PDF font does not reliably support non-Latin writing systems.
  // Reject rather than silently produce a report with corrupted personal data.
  if (fields.some((field) => /[^\x09\x0a\x20-\x7e\xa0-\xff]/.test(field))) {
    throw new Error("UNSUPPORTED_CHARACTERS");
  }

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const bottom = pageHeight - 19;
  let y = 20;

  const nextPage = () => {
    pdf.addPage();
    y = 20;
  };
  const reserve = (height: number) => {
    if (y + height > bottom) nextPage();
  };
  const line = (text: string, options: { bold?: boolean; color?: [number, number, number]; size?: number; indent?: number } = {}) => {
    const { bold = false, color = [51, 65, 72], size = 10, indent = 0 } = options;
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
    const parts = pdf.splitTextToSize(printableText(text), contentWidth - indent) as string[];
    for (const part of parts.length ? parts : [""]) {
      reserve(6);
      pdf.text(part, margin + indent, y);
      y += 5.2;
    }
  };
  const heading = (text: string) => {
    reserve(18);
    y += 4;
    line(text.toUpperCase(), { bold: true, color: [11, 92, 88], size: 10 });
    pdf.setDrawColor(206, 224, 220);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 6;
  };
  const list = (title: string, items: string[], empty: string) => {
    heading(title);
    const filtered = items.filter((item) => item.trim().length > 0);
    if (!filtered.length) {
      line(empty, { color: [95, 111, 114] });
    } else {
      for (const item of filtered) {
        reserve(12);
        line(`- ${item}`, { indent: 2 });
        y += 2;
      }
    }
  };

  line("AI RESUME ANALYSER", { bold: true, color: [11, 92, 88], size: 10 });
  y += 3;
  line("Resume analysis report", { bold: true, color: [12, 28, 35], size: 20 });
  y += 2;
  line(`Resume: ${report.filename}`, { color: [78, 96, 99], size: 9 });
  y += 4;
  heading("Overall score");
  line(scoreText(report.overall), { bold: true, color: [11, 92, 88], size: 20 });
  y += 3;
  line("ATS-style guidance based on the saved analysis.", { color: [95, 111, 114], size: 9 });

  heading("Category scores");
  if (!report.categoryScores.length) line("No category scores were recorded.", { color: [95, 111, 114] });
  for (const category of report.categoryScores) {
    reserve(17);
    line(`${category.label}: ${scoreText(category.value)}`, { bold: true, size: 9 });
    pdf.setFillColor(226, 237, 234);
    pdf.roundedRect(margin, y, contentWidth, 2, 1, 1, "F");
    if (Number.isFinite(category.value) && category.value > 0) {
      pdf.setFillColor(62, 156, 143);
      pdf.roundedRect(margin, y, contentWidth * Math.min(category.value, 100) / 100, 2, 1, 1, "F");
    }
    y += 7;
  }

  list("Strengths", report.strengths, "No strengths were recorded.");
  list("Areas to improve", report.weaknesses, "No weaknesses were recorded.");
  list("Prioritized suggestions", report.suggestions, "No suggestions were recorded.");
  list("ATS warnings", report.atsWarnings, "No ATS warnings were recorded.");

  if (typeof report.matchScore === "number" && Number.isFinite(report.matchScore)) {
    heading("Job match");
    line(`Match score: ${scoreText(report.matchScore)}`, { bold: true });
    list("Matched skills", report.matchedSkills ?? [], "No matched skills were recorded.");
    list("Missing skills", report.missingSkills ?? [], "No missing skills were recorded.");
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setDrawColor(206, 224, 220);
    pdf.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(95, 111, 114);
    pdf.text("AI Resume Analyser - private report", margin, pageHeight - 9);
    pdf.text(`Page ${page} of ${pages}`, pageWidth - margin, pageHeight - 9, { align: "right" });
  }
  return pdf;
}

export function DownloadReport({ report }: { report: DownloadReportData }) {
  const [isPreparing, setIsPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setIsPreparing(true);
    setError(null);
    try {
      const pdf = await createReportPdf(report);
      const basename = report.filename.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "resume";
      pdf.save(`${basename}-analysis.pdf`);
    } catch (cause) {
      setError(cause instanceof Error && cause.message === "UNSUPPORTED_CHARACTERS"
        ? "This report contains characters the PDF font cannot display. Use your browser's Print > Save as PDF to preserve them."
        : "The report could not be prepared. Please try again.");
    } finally {
      setIsPreparing(false);
    }
  }

  return <div className="space-y-2">
    <Button type="button" variant="outline" onClick={download} disabled={isPreparing} className="border-cyan-300/30 bg-transparent text-cyan-100 hover:bg-cyan-300/10 hover:text-white">
      {isPreparing ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <FileDown className="size-4" aria-hidden="true" />}
      {isPreparing ? "Preparing PDF..." : "Download PDF report"}
    </Button>
    {error ? <p role="alert" className="text-sm text-red-200">{error}</p> : null}
  </div>;
}
