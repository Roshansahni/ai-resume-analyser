const MEBIBYTE = 1024 * 1024;

function readBoundedInteger(
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= minimum && parsed <= maximum
    ? parsed
    : fallback;
}

function readBoundedNumber(
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed >= minimum && parsed <= maximum
    ? parsed
    : fallback;
}

/** Public-safe upload limits. The browser only uses these as early feedback; the server enforces them again. */
export const RESUME_UPLOAD_CONFIG = {
  maxFileSizeBytes: readBoundedInteger(
    process.env.NEXT_PUBLIC_RESUME_MAX_FILE_SIZE_BYTES,
    5 * MEBIBYTE,
    1 * MEBIBYTE,
    20 * MEBIBYTE,
  ),
  maxPages: readBoundedInteger(process.env.RESUME_MAX_PAGES, 10, 1, 50),
  minimumTextCharacters: readBoundedInteger(
    process.env.RESUME_MIN_TEXT_CHARACTERS,
    30,
    30,
    2_000,
  ),
  maximumExtractedCharacters: readBoundedInteger(
    process.env.RESUME_MAX_EXTRACTED_CHARACTERS,
    1_000_000,
    10_000,
    2_000_000,
  ),
  resumeConfidenceThreshold: readBoundedNumber(
    process.env.RESUME_CLASSIFICATION_THRESHOLD,
    0.7,
    0.5,
    0.95,
  ),
} as const;

export const ATS_SCORE_WEIGHTS = {
  keyword: 0.2,
  skill: 0.2,
  experience: 0.2,
  education: 0.1,
  projects: 0.15,
  formatting: 0.15,
} as const;
