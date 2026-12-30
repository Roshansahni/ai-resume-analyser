# Testing report

Date: 30 December 2026. All application changes and commits are local. No remote was pushed and no production configuration was changed.

## Scope and environment

This repository is a Next.js/React/TypeScript application, not a Python application. There are no Python application files or Python requirements to install or byte-compile. A fresh Python virtual environment was created for inspection, but it is not used by this app. The host was macOS Darwin 27.3.0 arm64; Python 3.15.2, Node 26.13.1, npm 11.20.0. The README recommends Node 22 LTS; verification on Node 22 remains open.

The final clean npm installation resolved Next.js 16.5.3, React 19.2.8, TypeScript 5.9.3, Supabase JS 2.116.0 and SSR 0.12.7, unpdf 1.8.1, mammoth 1.12.3, adm-zip 0.6.1 and OpenAI 7.19.0. Next.js and its matching ESLint configuration were upgraded from 16.3.5 to address a reported critical dependency advisory; this is not a complete dependency remediation.

Login and password recovery use Supabase Auth; the server actions request recovery and save the password, and `/auth/confirm` exchanges a code or verifies a token hash before routing to the reset form. Supabase controls email delivery, password hashing, token lifetime and replay protection. Uploads are authenticated in `/api/resumes/upload`, validated and parsed in memory, classified, and stored as extracted text in Supabase Postgres; originals from new uploads are not retained. Analysis and matching use deterministic application code, and optional AI classification or feedback uses OpenAI. Reports can be displayed and exported as PDFs. Supabase Storage is used for originals retained by older records; Vercel hosts the deployed application.

The app reads the following configuration: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_TIMEOUT_MS`, `OPENAI_RETRY_COUNT`, `OPENAI_MAX_RESUME_CHARACTERS`, `OPENAI_MAX_JOB_CHARACTERS`, `RESUME_CLASSIFIER_USE_LLM`, `RESUME_CLASSIFICATION_THRESHOLD`, `RESUME_MAX_PAGES`, `RESUME_MAX_EXTRACTED_CHARACTERS`, `RESUME_MIN_TEXT_CHARACTERS`, and `NEXT_PUBLIC_RESUME_MAX_FILE_SIZE_BYTES`. Next.js loads local environment files; the app also reads uploaded document bytes, and Supabase migrations and the new email template are setup files. No real `.env.local`, account, email, reset link, resume, or paid API was used for tests. The test database and mailer were in-memory synthetic substitutes rather than a separate running Supabase instance.

## Baseline and final checks

Commands were run in clean temporary copies outside the iCloud-backed project directory, with a dummy localhost Supabase URL, a non-secret dummy publishable key, the OpenAI key unset and model classification disabled. They did not use real accounts or send email.

| Check | Before | After |
| --- | --- | --- |
| `npm ci --no-audit --no-fund` | Passed, 773 packages | Passed, 775 packages; warnings below |
| `npm test` | 45 passed, 0 failed | 66 passed, 0 failed |
| `npm run lint` | Passed | Passed |
| `npx tsc --noEmit --incremental false` | Passed | Passed |
| `npm run build -- --webpack` | Passed | Passed |
| `npm run build` | Not separately run | Passed with Turbopack |
| `node tests/run-login-fixture.mjs` | Not available | 1 browser test passed using a synthetic local auth adapter |
| Production startup from `/private/tmp` and HTTP GET `/`, `/login`, `/forgot-password`, `/reset-password`, `/api/health` | Started; each returned 200 | Started; each returned 200 |
| `npm audit --omit=dev` | 29 findings: 11 moderate, 16 high, 2 critical | 27 findings: 11 moderate, 15 high, 1 critical |

The npm installation emitted existing deprecation warnings for `whatwg-encoding` and ESLint 9, plus npm 11 install-script allowlist warnings for core-js, esbuild, fsevents and unrs-resolver. They are not resolved. The audit findings include transitive dependencies and mean this application should not be represented as fully production-ready. No forced or breaking audit upgrade was applied. Browser results and HTTP 200 checks do not establish real Supabase connectivity or prove a full production flow.

## Bugs and fixes

| ID / severity | Location | Reproduction and root cause | Change and regression |
| --- | --- | --- | --- |
| BUG-1 / high | `src/lib/auth/recovery.ts:7`, `src/app/auth/confirm/route.ts:20`, `src/app/auth/actions.ts` | In a mocked callback, a failed recovery verification returned HTTP 307 to `/forgot-password?error=recovery-link`, then HTTP 200, showing the error on the request page. The exact cause of the user's actual verification failure is unknown: the link, provider configuration and real email were not available. The screenshot is consistent with, but does not prove, a missing same-browser PKCE verifier, an expired/used link, or a configuration problem. | Failed recovery callbacks now redirect to `/reset-password?error=recovery-link`, where a clear error and link to request another are shown. Valid mocked callbacks go to the reset form, and a successful mocked update signs out and routes to login. A token-hash email template and optional canonical `APP_URL` were added. `tests/password-recovery.test.ts` and `tests/recovery-flow.test.ts` cover the routing and synthetic provider flow. The prior tests' expected error destination was intentionally updated because it encoded the reported bounce. |
| BUG-2 / high, production cause unverified | `src/lib/resume/file-validation.ts:39`, `src/lib/resume/extract-text.ts:182` | The screenshot showed “Something went wrong while uploading your resume.” It came from the earlier visual-only local preview on port 3002, whose fake database lacked an insert implementation; a synthetic upload reproduced its generic HTTP 500. This does not prove that production failed for the same reason. The user's PDF was not supplied, so it was not tested, and a complete traceback for that actual file was unavailable. Separately, a valid PDF with `application/octet-stream` was incorrectly rejected, and DOCX header/footer text was omitted. | Accept generic PDF MIME only after file-signature validation; extract referenced internal DOCX headers/footers from size-checked archives; show specific legacy DOC and encrypted PDF guidance. `tests/upload-mime-regression.test.ts` and `tests/upload-route.test.ts` exercise the actual upload handler with synthetic files and an in-memory backend. The observed preview failure is explained, but the user's actual file and production upload remain unverified. |
| SCORING / medium | `src/lib/analysis/resume-engine.ts` | Baseline omitted C++, C# and .NET, allowed non-finite inputs to produce NaN, and claimed all skills matched when no job skills were detected. Three targeted regressions failed against the original engine. | Match symbol-bearing skills with boundaries, clamp non-finite scores, and give actionable empty-skill guidance. `tests/analysis-edge-cases.test.ts` passes against the fix. |
| DEPENDENCIES / high | `package.json`, `package-lock.json` | The pinned Next.js release appeared in a critical production dependency advisory. | Upgrade Next.js and its matching ESLint config to 16.5.3, with a clean install and build. Other audit findings remain. |

Synthetic recovery redirect chains: before, `/auth/confirm` → **307** `/forgot-password?error=recovery-link` → **200**; after, `/auth/confirm` → **307** `/reset-password?error=recovery-link` → **200**. A valid mocked callback redirects **307** to `/reset-password`; the synthetic action updates the fake password, signs out, and rejects a reused synthetic token. These checks do not demonstrate real Supabase token expiration, hashing, single-use enforcement or actual email delivery.

## Flow coverage and gaps

- Login: mocked real server actions cover successful and rejected credentials, logout invocation and safe return paths. A separate browser fixture covers the UI, a synthetic cookie, logout and a protected redirect. Real Supabase sessions and two-user RLS were not tested.
- Recovery: real callback and actions were exercised using a fake provider, including equal responses for known/unknown synthetic addresses, an encoded token, invalid/expired/reused fake tokens, and a short password. The provider was mocked; real email, actual password hashes and provider-enforced token lifecycle remain unverified. Full live cross-browser recovery and all UI validation cases were not exercised.
- Upload: the actual route was tested with repeated synthetic PDF and DOCX uploads, including DOCX table/header/footer, content mismatch, empty/corrupt/oversize files, legacy DOC, encrypted and image-only PDF, authentication and simulated database errors. Starting the production server from another directory was checked; uploading through that running server was not. The screenshot's original file and live service were unavailable. Some MIME, Unicode, malformed-document and device combinations remain untested.
- New uploads intentionally support PDF and DOCX only, a five-page PDF limit and 5 MiB size limit; legacy TXT, RTF, HTML and ODT extraction tests do not mean those formats are accepted for new uploads. This preserves the existing upload policy. Scanned PDFs require OCR, which is not installed.
- Vercel's function request-body limit can be lower than the app's advertised 5 MiB limit, so uploads near that limit need deployment-specific verification or a separately designed upload architecture. The application's body-limit handler has tests, but this does not override the hosting limit.
- Scoring: existing and new synthetic tests exercise bounded deterministic scores, no-match behavior, common sections, deduplication, case and symbol boundaries. The vocabulary and section heuristics remain incomplete, and generated results should be reviewed.
- AI: missing key, invalid provider response, timeout, network/error responses and other error paths are tested with mocks. The paid service, actual billing, production API keys, model behavior and all export formats were not tested end to end. Real email delivery was not tested.
- Privacy/security: new uploads are processed in memory; archive size and path checks remain in force. No real documents, credentials or tokens were logged in the tests. Live provider password hashing, reset-token storage and logging, real RLS isolation, rate limiting across server instances, and a complete HTML escaping/privacy audit remain unverified. The app's health endpoint is a liveness check, not a Supabase health check.

## Configuration and decisions needed

1. In Supabase Authentication → URL Configuration, set the Site URL to the canonical app origin and allow the relevant `/auth/confirm` redirect URL. Set `APP_URL` to that origin in the application environment. In Authentication → Email Templates → Reset Password, apply `supabase/templates/recovery.html`; repository changes do not update the hosted template. Send a fresh recovery email and test the complete flow with a dedicated non-production account. Do not share the token or password. The hosted project's email provider and redirect configuration are unverified.
2. Retest the affected PDF against the real application after deploying these changes through your normal process. Do not upload private resumes to the synthetic test fixture. A failing real file or live provider configuration may require further investigation.
3. Decide how to resolve the remaining dependency advisories, confirm a supported Node LTS deployment, test two-user RLS and shared rate limiting, and address the hosting upload-size constraint before claiming production readiness.

## Install, run and test

Use Node 22 LTS and npm 10 or newer. In a new checkout, run `npm ci`; copy `.env.example` to `.env.local` and enter your own Supabase settings. Configure a separate non-production Supabase project, apply the migrations listed in `README.md`, and configure the recovery template as above. The optional OpenAI key is needed only for model-based features; never commit environment files. Start with `npm run dev` and open `http://localhost:3000`.

Run `npm run lint`, `npx tsc --noEmit --incremental false`, `npm test`, `node tests/run-login-fixture.mjs` and `npm run build`. The fixture requires Playwright Chromium; install it with `npx playwright install chromium` if needed. For live integration checks, use only a dedicated test Supabase project and test accounts; never point automated tests at real customer accounts. The fixture and unit tests use simulated services and cannot verify delivery or production behavior.
