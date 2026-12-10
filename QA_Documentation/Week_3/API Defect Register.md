# Week 3 API Defect Register

## Confirmed API defects

**None recorded.** No live API request was executed, so no API behavior has been confirmed as defective. This must not be interpreted as proof that no API defects exist.

| Defect ID | Endpoint | Reproduction / expected / actual | Severity | Priority | Evidence | Status |
|---|---|---|---|---|---|---|
| — | — | No confirmed API defects from executed HTTP tests; zero requests were sent. | — | — | No execution evidence exists yet. | Not assessed |

## Related previously closed issue

Week 2 defect D-01 concerned the Vitest hook timeout during local PGlite migration setup. It was a test-infrastructure reliability issue, not an API defect. The test scripts were configured with a 60-second hook timeout and the existing suite passed. See the [Week 2 QA practical submission](../../QA_PRACTICAL_SUBMISSION.md).

## Follow-up

Execute the prepared Postman collection against an isolated Supabase test project. Add a defect only when a repeatable observed result differs from the documented API behavior, and attach redacted request/response evidence.
