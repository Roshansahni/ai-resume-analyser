import { RESUME_DETECTION_CONFIG } from "./detection-config";

export type ResumeDetection = {
  score: number;
  signals: string[];
  negative_signals: string[];
};

/** Score only local signals; never retain the applicant's text in these labels. */
export function detectResume(text: string): ResumeDetection {
  const lines = text.split(/\r?\n/).map((line) => line.trim().replace(/:$/, "").trim());
  const matchedHeadings = RESUME_DETECTION_CONFIG.headings.filter(({ pattern }) => lines.some((line) => pattern.test(line)));
  const signals: string[] = matchedHeadings.slice(0, 4).map(({ label }) => `${label} heading`);
  let score = Math.min(4, matchedHeadings.length) * 15;

  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) { score += 10; signals.push("Email address"); }
  const phoneCandidates = text.match(/\+?\d[\d ().-]{7,}\d/g) ?? [];
  if (phoneCandidates.some((value) => { const digits = value.replace(/\D/g, "").length; return digits >= 10 && digits <= 15; })) { score += 5; signals.push("Phone number"); }
  if (/(?:linkedin\.com\/|github\.com\/|\bportfolio\b[^\n]{0,80}(?:https?:\/\/|www\.))/i.test(text)) { score += 5; signals.push("Professional profile or portfolio link"); }

  const dateRange = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)?\s*(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)?\s*(?:19|20)\d{2}|present|current)\b/gi;
  if ((text.match(dateRange) ?? []).length >= 2) { score += 10; signals.push("Two or more date ranges"); }
  if ((text.match(/^\s*[-*•▪◦●]\s+\S/gm) ?? []).length >= 3) { score += 5; signals.push("Three or more bullet points"); }
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  if (words >= 150 && words <= 1500) { score += 5; signals.push("150–1500 words"); }

  const lowerText = text.toLowerCase();
  const negative_signals = RESUME_DETECTION_CONFIG.nonResumeMarkers.filter((marker) => new RegExp(`\\b${marker}\\b`, "i").test(lowerText));
  score -= negative_signals.length * 15;
  return { score: Math.max(0, Math.min(100, score)), signals, negative_signals: [...negative_signals] };
}

export type ResumeClassification = {
  is_resume: boolean;
  confidence: number;
  document_type: string;
  reason: string;
};

export type ResumeGateDecision = {
  status: "accepted" | "rejected" | "confirmation";
  source: "heuristic" | "ai" | "confirmed";
  documentType: string | null;
  userConfirmed: boolean;
};

/** The confirmation flag can only resolve an ambiguous result, never a rejection. */
export async function decideResumeUpload(
  detection: ResumeDetection,
  classify: () => Promise<ResumeClassification>,
  confirmed = false,
): Promise<ResumeGateDecision> {
  if (detection.score < RESUME_DETECTION_CONFIG.rejectBelow) {
    return { status: "rejected", source: "heuristic", documentType: null, userConfirmed: false };
  }
  if (detection.score >= RESUME_DETECTION_CONFIG.acceptAt) {
    return { status: "accepted", source: "heuristic", documentType: "resume", userConfirmed: false };
  }

  try {
    const result = parseResumeClassification(await classify());
    if (result.confidence >= RESUME_DETECTION_CONFIG.aiConfidence) {
      return {
        status: result.is_resume ? "accepted" : "rejected",
        source: "ai", documentType: result.document_type, userConfirmed: false,
      };
    }
  } catch {
    // Missing service, invalid responses and timeouts require confirmation.
  }
  return confirmed
    ? { status: "accepted", source: "confirmed", documentType: null, userConfirmed: true }
    : { status: "confirmation", source: "ai", documentType: null, userConfirmed: false };
}

/** A heuristic signal, not a statistically calibrated probability. */
export function classifyResume(text: string, threshold = 0.7): ResumeClassification {
  const value = text.toLowerCase();
  const safeThreshold = Number.isFinite(threshold) && threshold >= 0.5 && threshold <= 0.95
    ? threshold : 0.7;
  const has = (pattern: RegExp) => pattern.test(value);
  const nonResumeSignals: Array<[string, RegExp[]]> = [
    ["invoice", [/\binvoice\s*(?:number|no\.?|#|date)\b/, /\b(?:amount due|bill to|invoice total|payment due)\b/]],
    ["syllabus", [/\b(?:course syllabus|course code|course objectives|learning outcomes)\b/, /\b(?:semester|credits|course instructor|unit\s+[ivx0-9]+)\b/]],
    ["article", [/\b(?:published on|published by|news article|latest news)\b/, /\b(?:read more|related articles|subscribe|reporter|editorial)\b/]],
  ];

  for (const [documentType, patterns] of nonResumeSignals) {
    if (patterns.every(has)) {
      return { is_resume: false, confidence: 0.9, document_type: documentType,
        reason: `This document appears to be ${documentType === "article" ? "an" : "a"} ${documentType}, rather than a resume.` };
    }
  }

  const sections = [
    /\b(?:work experience|professional experience|employment history|experience|internships?)\b/,
    /\b(?:education|academic background|qualifications?|university|college)\b/,
    /\b(?:technical skills|skills|technologies|competencies)\b/,
    /\b(?:projects?|portfolio)\b/,
    /\b(?:certifications?|achievements?|awards|volunteer(?:ing)?)\b/,
    /\b(?:professional summary|career objective|profile summary)\b/,
  ].filter(has).length;
  const contact = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text) ||
    /(?:\+?\d[\d ().-]{7,}\d)/.test(text) || /\b(?:linkedin\.com|github\.com)\b/i.test(text);
  const marker = /\b(?:resume|résumé|curriculum vitae|cv)\b/i.test(text);
  const confidence = Math.min(0.99, Math.round((0.36 + Math.min(sections, 4) * 0.12 + (contact ? 0.1 : 0) + (marker ? 0.05 : 0)) * 100) / 100);
  const isResume = text.trim().length >= 30 && sections >= 2 && confidence >= safeThreshold;
  return {
    is_resume: isResume,
    confidence,
    document_type: isResume ? "resume" : "unclassified document",
    reason: isResume
      ? "The document contains several common resume sections."
      : "We could not confidently identify this as a resume. Include relevant sections such as education, skills, projects, or experience.",
  };
}

/** Reject malformed or unexpected model output before it is used. */
export function parseResumeClassification(input: unknown): ResumeClassification {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid classification response.");
  const data = input as Record<string, unknown>;
  const keys = Object.keys(data).sort().join(",");
  if (keys !== "confidence,document_type,is_resume,reason" ||
      typeof data.is_resume !== "boolean" || typeof data.confidence !== "number" ||
      !Number.isFinite(data.confidence) || data.confidence < 0 || data.confidence > 1 ||
      typeof data.document_type !== "string" || !data.document_type.trim() || data.document_type.length > 80 ||
      typeof data.reason !== "string" || !data.reason.trim() || data.reason.length > 300) {
    throw new Error("Invalid classification response.");
  }
  return { is_resume: data.is_resume, confidence: data.confidence,
    document_type: data.document_type, reason: data.reason };
}
