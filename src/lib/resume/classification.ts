export type ResumeClassification = {
  is_resume: boolean;
  confidence: number;
  document_type: string;
  reason: string;
};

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
