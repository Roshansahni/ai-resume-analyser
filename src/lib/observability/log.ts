type LogContext = Record<string, boolean | number | string | null | undefined>;

/**
 * Emit structured operational logs without document text, email addresses, or provider secrets.
 * These logs are safe to send to a platform log sink.
 */
export function logEvent(event: string, context: LogContext = {}) {
  console.info(JSON.stringify({ event, ...context }));
}

export function logError(event: string, context: LogContext = {}) {
  console.error(JSON.stringify({ event, ...context }));
}
