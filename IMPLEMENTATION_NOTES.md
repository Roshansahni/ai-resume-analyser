# Local implementation notes

These changes are in the working tree and include the preceding landing-page and password-recovery work. They have not been deployed as part of this update. Existing unrelated files `node_modules 2/` and `src/app/page 2.tsx` were left untouched.

## Presentation and authentication

- `src/app/page.tsx`: renders the componentized landing page.
- `src/app/globals.css`, `src/app/layout.tsx`, `src/app/theme.css`: global styling, theme provider, and shared theme values.
- `src/components/theme-provider.tsx`, `src/components/theme-toggle.tsx`: persistent light/dark preference and accessible control.
- `src/components/landing/landing-page.tsx`, `landing-nav.tsx`, `landing.css`: landing sections, responsive navigation, and styling.
- `src/components/landing/card-3d.tsx`, `hero-3d-scene.tsx`, `hero-visual.tsx`: restrained card tilt and lazily loaded 3D visual with fallback.
- `src/components/landing/motion-preference.tsx`, `reveal.tsx`, `report-preview.tsx`: reduced-motion control, reveals, and sample report.
- `src/components/auth/auth-form.tsx`, `auth-form.css`: redesigned login and registration forms.
- `src/components/auth/password-recovery-form.tsx`, `src/lib/auth/recovery.ts`, `src/app/auth/actions.ts`, `src/app/auth/confirm/route.ts`, `src/app/forgot-password/page.tsx`: password recovery and confirmation handling.
- `src/app/dashboard/page.tsx`, `src/app/about/page.tsx`, `src/app/faq/page.tsx`: dashboard theme control and updated product information.

## Upload and analysis

- `src/app/upload/page.tsx`, `src/components/resumes/resume-upload-form.tsx`: supported-format guidance, client validation, progress, and confirmation flow.
- `src/app/api/resumes/upload/route.ts`, `src/lib/resume/read-upload-form.ts`: authenticated upload, bounded request body, detection, and in-memory processing without retaining new originals.
- `src/lib/resume/detection-config.ts`, `classification.ts`, `eligibility.ts`: configurable detection signals, decisions, and checks before analysis.
- `src/lib/resume/file-validation.ts`, `extract-text.ts`: PDF/DOCX intake validation, safe archive checks, extraction, and PDF page limit.
- `src/lib/resume/storage.ts`, `src/app/resumes/actions.ts`, `src/app/resumes/page.tsx`: distinguish new text-only records from legacy stored originals.
- `src/lib/ai/resume-classifier.ts`, `resume-feedback.ts`: bounded ambiguous-document classification and AI feedback validation.
- `src/lib/analysis/resume-engine.ts`, `resume-sections.ts`: preserve scoring while extracting sections and identifying review suggestions.
- `src/app/analysis/actions.ts`, `src/app/analysis/page.tsx`, `src/components/analysis/download-report.tsx`: analysis eligibility, detected signals, report details, and PDF export.

## Verification and setup

- `tests/ai-document-decision.test.ts`, `analysis-details.test.ts`, `document-fixtures.test.ts`, `document-gate.test.ts`, `password-recovery.test.ts`, `resume-eligibility.test.ts`, `upload-body-limit.test.ts`: AI decisions, analysis, fixture extraction, gate, recovery, eligibility, and bounded-upload regression tests.
- `tests/e2e/frontend.spec.ts`, `playwright.config.ts`: responsive, reduced-motion, authentication, and invoice-upload browser tests; authenticated cases require a dedicated test account.
- `package.json`, `package-lock.json`: report-export and browser-test dependencies and test command.
- `.gitignore`: excludes browser-test output.
- `README.md`: setup, testing, privacy, and feature documentation.
- `IMPLEMENTATION_NOTES.md`: this file list.
