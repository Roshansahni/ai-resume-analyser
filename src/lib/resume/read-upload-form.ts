/** A multipart request exceeded the maximum bytes allowed before parsing. */
export class UploadBodyTooLargeError extends Error {}
export class InvalidUploadBodyError extends Error {}

/**
 * Do not trust Content-Length: it may be absent or inaccurate. Limit the
 * actual request stream before handing it to the multipart parser.
 */
export async function readUploadForm(request: Request, maxBytes: number) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new UploadBodyTooLargeError();
  }

  if (!request.body) throw new InvalidUploadBodyError();
  const reader = request.body.getReader();
  const chunks: BlobPart[] = [];
  let bytesRead = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytesRead += value.byteLength;
      if (bytesRead > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new UploadBodyTooLargeError();
      }
      // Copy the chunk so each Blob part is backed by its own ArrayBuffer.
      chunks.push(Uint8Array.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  try {
    return await new Response(new Blob(chunks), {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    throw new InvalidUploadBodyError();
  }
}
