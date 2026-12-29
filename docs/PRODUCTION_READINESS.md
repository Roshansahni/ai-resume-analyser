# Production readiness notes

The workspace interface and public liveness endpoint have been updated and tested locally. These changes still require deployment and the following checks before describing the service as production-ready.

## Upload request limit

The application accepts PDF and DOCX files up to 5 MiB, but Vercel Functions accept 4.5 MB request bodies by default, including multipart overhead. Some otherwise valid files may therefore be rejected by the host before the upload route runs. The UI now explains a 413 response. To support the full 5 MiB in production, use a suitably secured direct-upload architecture with reliable cleanup, or evaluate Vercel's larger request-body option and its plan and configuration requirements. Do not retain uploaded originals beyond processing unless the user changes the privacy requirement.

Reference: https://vercel.com/docs/functions/limitations#request-body-size

## Rate limiting and AI cost controls

Upload throttling in `src/lib/security/rate-limit.ts` is in memory, so limits are independent on each serverless instance and are not durable. AI feedback does not currently have a shared per-user quota. Before broad public use, configure a shared, atomic rate limiter and per-account AI usage limits, with monitoring and spend controls. Test that authentication and failures do not silently bypass those limits.

## End-to-end verification

With dedicated test accounts and the actual production-equivalent Supabase configuration, verify sign-in and recovery, valid and invalid uploads, resume analysis and job matching, deletion behavior, and isolation between two users. Confirm that new original files are not retained, existing legacy files remain accessible as intended, and error and alert monitoring can reach `/api/health`. Tests using sample data do not establish live database or storage policy correctness.
