/** Resume detection is a configurable heuristic, not a calibrated probability. */
export const RESUME_DETECTION_CONFIG = {
  rejectBelow: 30,
  acceptAt: 70,
  aiConfidence: 0.7,
  maxPdfPages: 5,
  maxUploadBytes: 5 * 1024 * 1024,
  headings: [
    { label: "Experience", pattern: /^(?:work\s+)?experience$/i },
    { label: "Education", pattern: /^education$/i },
    { label: "Skills", pattern: /^skills$/i },
    { label: "Projects", pattern: /^projects$/i },
    { label: "Summary or Profile", pattern: /^(?:summary|profile)$/i },
    { label: "Certifications or Achievements", pattern: /^(?:certifications|achievements)$/i },
  ],
  nonResumeMarkers: ["invoice", "amount due", "bill to", "abstract", "table of contents", "this is to certify", "terms and conditions"],
} as const;

export const CLASSIFIER_DOCUMENT_TYPES = [
  "resume", "cv", "cover_letter", "job_description", "invoice", "research_paper", "certificate", "report", "other",
] as const;
