# Changelog

## Unreleased

- Documented the baseline resume-processing audit and the original optional-coaching prompt in `docs/AUDIT.md`.
- Added configurable processing limits and PDF extraction metrics, including page count and empty-page ratio. Oversized extracted text is rejected with an explanation instead of being silently cut off.
- Released the PDF parser after extraction, recognized UTF-16 byte-order marks in text validation, and limited parser-error logging to the error type.
- Added a resume classification gate and structured classification validation to reduce analysis of unrelated documents. The classifier is heuristic and can make mistakes.
- Added a JSON schema and runtime validation for optional AI coaching, requiring each feedback item to cite text from the provided resume, with bounded input and retry/timeout handling.
- Added request-scoped logging, a lightweight per-process upload limiter, and a liveness endpoint. A shared limiter is still needed across production instances.

See the test results from the current run before treating this unreleased work as verified or deployed.
