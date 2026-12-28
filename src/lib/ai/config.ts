import "server-only";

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

export const AI_CONFIG = {
  model: process.env.OPENAI_MODEL || "gpt-5-mini",
  timeoutMs: readBoundedInteger(process.env.OPENAI_TIMEOUT_MS, 20_000, 1_000, 60_000),
  retryCount: readBoundedInteger(process.env.OPENAI_RETRY_COUNT, 1, 0, 3),
  maximumResumeCharacters: readBoundedInteger(
    process.env.OPENAI_MAX_RESUME_CHARACTERS,
    24_000,
    2_000,
    80_000,
  ),
  maximumJobCharacters: readBoundedInteger(
    process.env.OPENAI_MAX_JOB_CHARACTERS,
    8_000,
    500,
    40_000,
  ),
  classifierEnabled:
    process.env.RESUME_CLASSIFIER_USE_LLM !== "false",
} as const;
