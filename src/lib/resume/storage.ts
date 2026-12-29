/** New uploads keep extracted text only; legacy records can still reference a private object. */
export function hasStoredOriginal(fileUrl: string | null | undefined) {
  return Boolean(fileUrl && !fileUrl.startsWith("extracted-only:"));
}
