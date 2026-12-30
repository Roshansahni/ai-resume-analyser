# AI Resume Analyser

AI Resume Analyser is a full-stack web application for uploading a resume, extracting real text, generating a deterministic ATS-style report, comparing the resume with saved job descriptions, and tracking practical improvements. Ambiguous uploads may be checked with OpenAI; AI coaching is separately requested by the user.

It is suitable for a college demonstration. Scores are guidance, not a claim that the app can reproduce an employer's applicant-tracking-system decision.

## Features

- Supabase email/password authentication, confirmation flow, and protected routes.
- Per-user dashboard, resume library, job-description library, reports, and improvement tracker.
- Upload PDF or DOCX resumes up to 5 MB; text-based PDFs may have up to five pages.
- One common pipeline: validate → detect format → extract and normalize text → classify → persist → analyse.
- New original files are processed in memory and not retained; extracted resume text and analysis results are saved to the user's account.
- Deterministic ATS scores for keywords, skills, experience, education, projects, and formatting.
- Resume-to-job matching with matched and missing skills.
- Downloadable PDF analysis reports and a landing-page motion preference, with reduced motion available.
- Server-side OpenAI feedback uses structured output and checks cited quotations against the resume. See the privacy and classification configuration before enabling model-based classification.

## Stack

| Layer | Technology |
| --- | --- |
| Web | Next.js App Router, React, TypeScript |
| UI | Tailwind CSS, shadcn-style components, Lucide |
| Data and authentication | Supabase Auth, Postgres, Row Level Security |
| File storage | Private Supabase Storage bucket for existing previously uploaded files |
| New-upload parsing | `unpdf`, `mammoth` |
| AI (optional) | OpenAI Responses API, `gpt-5-mini` by default |
| Deployment | Vercel |

## Structure

```text
src/app/                 # App Router pages, server actions, and upload route
src/components/          # Authentication, upload, and UI components
src/lib/resume/          # File validation and common text-extraction pipeline
src/lib/analysis/        # ATS scoring, matching, improvements
src/lib/ai/              # Optional server-side OpenAI feedback helper
src/lib/supabase/        # Browser, server, and proxy Supabase clients
supabase/migrations/     # Database, RLS, storage, and format migrations
tests/                   # Node test-runner regression tests
```

## Requirements

- Node.js **22 LTS** recommended (Node 20 LTS is also suitable).
- npm 10+.
- A Supabase project.
- An OpenAI API key for model-based verification of ambiguous uploads and optional AI feedback.

## Setup

1. Install dependencies.

   ```bash
   git clone https://github.com/Roshansahni/ai-resume-analyser.git
   cd ai-resume-analyser
   npm install
   ```

2. Copy `.env.example` to `.env.local` and add your own values. Never commit `.env.local`.

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   OPENAI_API_KEY=YOUR_OPENAI_KEY
   OPENAI_MODEL=gpt-5-mini
   ```

   `OPENAI_API_KEY` enables model-based verification of ambiguous uploads and the optional AI feedback feature. If the key is missing or classification is unavailable, ambiguous uploads require explicit user confirmation. To disable model-based classification, set `RESUME_CLASSIFIER_USE_LLM=false`; this reduces classification assurance. The key must never have a `NEXT_PUBLIC_` prefix.

3. Run every SQL migration in order in the Supabase SQL Editor:

   ```text
   supabase/migrations/20260918233000_initial_schema.sql
   supabase/migrations/20260919011000_improvements_tracking.sql
   supabase/migrations/20261004000000_expand_resume_upload_formats.sql
   ```

   The migrations create tables, indexes, RLS policies, private Storage for existing files, and improvement tracking. New uploads have an additional PDF/DOCX policy enforced by the application.

4. In Supabase **Authentication → URL Configuration**, set the Site URL to the application's canonical origin and allow its `/auth/confirm` URL (also allow `http://localhost:3000/auth/confirm` for local development). Set the optional server-side `APP_URL` to that origin in each environment. The default Supabase recovery email works across browsers. Its short-lived session travels in the URL fragment, which is removed on page load and verified against Auth on submit. Keep the reset page open until submission. If using custom SMTP, an optional alternative in **Authentication → Email Templates → Reset Password** is the template from `supabase/templates/recovery.html`. This template uses Supabase's token hash so a fresh recovery link can be opened in a different browser; the browser sends the hash to the server only when the user submits a new password. Supabase verifies it before any password update. Email previews do not consume the link. Apply and test these settings in the Supabase dashboard; updating this repository alone does not change your hosted project's email template.

5. Start the application.

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Commands

```bash
npm run dev     # development server
npm run lint    # ESLint; use Node 22 LTS
npx tsc --noEmit # TypeScript checks
npm test        # parser, validation, ATS, matching, and improvement tests
npm run test:e2e # Playwright browser tests against the running dev server
npm run build   # production build
npm start       # run the production build locally
```

For browser tests, first start the development server. Install Playwright Chromium with `npx playwright install chromium` if Chrome is not available. The authenticated upload and analysis tests require `E2E_EMAIL` and `E2E_PASSWORD` for a dedicated test account; without those variables they are skipped. `E2E_BASE_URL` can select a different test server. Do not use production credentials for automated tests.

## File processing

| Format | Text extraction | Notes |
| --- | --- | --- |
| PDF | `unpdf` | Supports text-based PDFs up to five pages. Image-only PDFs return an OCR-required message. |
| DOCX | `mammoth` | Extracts actual Word document text. |

The application never executes an uploaded file. The server checks the extension, browser MIME type, file size and content before extracting text. New originals are processed in memory and are not uploaded to Supabase Storage or available for later download. The extracted text and results are retained in the user's database records so analysis and history continue to work. Files uploaded before this change remain in private storage until the owner deletes them; their existing download flow remains available.

The resume gate assigns a 0–100 heuristic score using signals such as section headings and contact information, and penalties for common non-resume markers. Scores below 30 are rejected; scores of 70 or above are accepted. For scores of 30–69, model-based classification is enabled by default and sends up to the first 3,000 characters of extracted text to OpenAI. A confident model decision accepts or rejects the document. If classification is uncertain, disabled or unavailable, the user must explicitly confirm before continuing; confirmation cannot override a clear rejection. The score is a heuristic, not a calibrated probability, and some valid short or unconventional resumes may be rejected. Thresholds and limits are in `src/lib/resume/detection-config.ts`.

The AI feedback request uses a bounded excerpt and labels omitted content. The PDF report is generated in the browser. The landing-page motion control offers full or reduced motion and initially respects the operating-system preference.

## Security design

- 5 MB maximum upload size with content, MIME, and extension validation.
- Safe archive handling: rejects traversal paths, encrypted ZIP entries, and excessive decompressed size.
- Private Supabase Storage bucket and owner-only Storage policies for retained legacy files; new uploads do not store originals.
- Per-user RLS for database records, plus authenticated owner filters in application queries and mutations.
- Short-lived signed download URLs for retained legacy files only.
- Generic user-safe errors; filesystem paths, stack traces, and provider errors are not returned to browsers.
- OpenAI key stays server-side; AI input sizes are bounded and uploaded content is explicitly treated as untrusted.
- `/api/health` reports application liveness only; it does not verify Supabase or OpenAI availability.

## Vercel deployment

Set these Production environment variables in Vercel → Project → Settings → Environment Variables:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
OPENAI_API_KEY              # optional; enables model-based verification and AI feedback
OPENAI_MODEL=gpt-5-mini
APP_URL                     # canonical application origin, e.g. https://your-app.example
```

Redeploy after changing variables, then set the deployed Vercel URL as the Supabase Auth Site URL and redirect URL.

## Limitations and next steps

- Scanned/image-only PDFs require OCR; OCR is intentionally not bundled.
- Extraction may miss content in unusual layouts, images, tables, or custom fonts. Review extracted content and results before relying on them.
- The downloadable report's built-in PDF font does not support every writing system. If the download warns about unsupported characters, use the browser's Print → Save as PDF option instead.
- New uploads currently accept PDF and DOCX only. Older records and their previously stored originals are preserved.
- Deterministic scores are heuristics, not recruiter or commercial-ATS decisions. The skills vocabulary and section detection are incomplete and can disadvantage unfamiliar occupations or resume formats.
- AI feedback requires a configured OpenAI account, API billing, and the user's consent to send selected text.
- Model-generated feedback can vary and can be incorrect; never add a suggested claim unless it is true. A classifier can also reject a valid resume or accept a non-resume.
- Any process-local rate limiter is per server instance and resets on restart; it is not a shared production quota across serverless instances. For public deployment, use a shared rate limiter or an edge service.
- Before a broad public release, address the remaining dependency advisories and complete the two-user RLS verification in [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md).

## Evaluation documents

- [FINAL_TEST_REPORT.md](FINAL_TEST_REPORT.md) records actual audit and verification results.
- [docs/AUDIT.md](docs/AUDIT.md) records the baseline audit and original prompt; [CHANGELOG.md](CHANGELOG.md) tracks the current changes.
- [DEMO_CHECKLIST.md](DEMO_CHECKLIST.md) provides a reproducible live-demo script and recovery steps.
