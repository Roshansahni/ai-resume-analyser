type LimitEntry = { count: number; resetAt: number };

const buckets = new Map<string, LimitEntry>();
const MAX_BUCKETS = 5_000;

/**
 * Lightweight in-memory protection for the upload route. A managed, shared limiter
 * should replace this when the app is deployed to multiple regions/instances.
 */
export function allowRequest(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
) {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [bucketKey, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(bucketKey);
      }
      if (buckets.size >= MAX_BUCKETS) {
        return { allowed: false, retryAfterSeconds: Math.ceil(windowMs / 1_000) };
      }
    }

    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1_000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}
