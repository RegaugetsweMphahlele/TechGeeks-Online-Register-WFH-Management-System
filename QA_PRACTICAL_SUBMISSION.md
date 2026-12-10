# Week 2 Software Testing and Defect Management

## QA findings report

**Application:** CAPACITI Online Register & WFH  
**Test environment:** Windows, Node.js v26.1.0, npm 11.13.0; Chromium-based integrated browser; PGlite for database and migration tests.  
**Follow-up verification:** 2026-12-10 (SAST, UTC+02:00)  
**Source execution record:** [TEST_PLAN.md](TEST_PLAN.md)

### Summary

The initial test pass covered signed-out routes and form validation, application helper tests, and database/RLS behavior using local test identities. The default test command initially failed when the PGlite migration setup exceeded Vitest's default 10-second hook timeout. D-01 was resolved by setting the hook timeout to 60 seconds in both test scripts.

After the change, `npm test` passed all 85 tests across 5 files, and `npm run test:db` passed all 51 database tests across 2 files. No production data was changed. Authenticated candidate and mentor journeys remain unverified because dedicated test accounts and controlled test data were unavailable.

**Overall outcome:** automated and signed-out checks passed; authenticated end-to-end coverage is partial and remains blocked. No unresolved functional defect was identified in the executed cases.

## Test execution records

| Test IDs | Result | Execution record |
|---|---|---|
| TP-01–TP-05 | PASS | Signed-out root redirected to login; empty and malformed sign-in validation appeared; password visibility toggle and input semantics were correct. |
| TP-06–TP-09 | PASS | Forgot-password navigation and return worked; malformed reset email was rejected inline; reset without a recovery session showed an expired-link state. |
| TP-10–TP-13 | PASS | Signed-out candidate and mentor routes redirected to login; unknown route and unauthorized page showed the expected states. |
| TP-14–TP-17 | PASS | Unit tests covered SAST date/week behavior, WFH validation, location handling, CSV escaping/formula neutralization, and reports. |
| TP-18 | PASS | Shift helper tests covered schedule arithmetic, state/actions, flags, totals, and weekly summaries. |
| TP-19–TP-21 | PASS | PGlite RLS tests covered profile permissions/visibility, attendance RPC rules and access, and WFH request/decision rules. |
| TP-22–TP-23 | PASS | PGlite shift tests covered lifecycle, breaks, authorization, corrections, audit trail, review, and candidate notice. |
| TP-24 | PASS | Learning demo tests covered candidate/course data and progress updates. |
| TP-25 | BLOCKED | No dedicated candidate test account; no live attendance or location data submitted. |
| TP-26 | BLOCKED | No dedicated mentor test account or controlled request data; no live decision, email, or notification triggered. |

### Command results

| Command | Result | Evidence |
|---|---|---|
| `npm test` | PASS | Follow-up run after D-01 fix: 5 test files, 85/85 tests passed. |
| `npm run test:db` | PASS | Follow-up run after D-01 fix: 2 test files, 51/51 tests passed. |
| `npm test -- --hookTimeout=60000` | PASS | Initial verification recorded in [TEST_PLAN.md](TEST_PLAN.md): 5 test files, 85/85 tests passed. |
| `npm run build` | PASS (previous run) | Production build succeeded; Vite reported a non-blocking main-chunk size advisory of approximately 804 KB. |
| `npm run lint` | PASS with warnings (previous run) | Exit code 0; 11 warnings were recorded: 10 fast-refresh export warnings and one set-state-in-effect warning. |

Build and lint were not rerun during the D-01 follow-up; their results above are the earlier results documented in the test plan.

## Defect and bug reports

### D-01 — Default test command times out during database setup

| Field | Details |
|---|---|
| Classification | Test infrastructure / reliability |
| Severity | Medium — the application behavior was not shown to be defective, but default test execution failed and left database coverage incomplete. |
| Priority | Medium |
| Environment | Vitest with PGlite migration setup; Windows, Node.js v26.1.0, npm 11.13.0. |
| Steps to reproduce (before fix) | Run `npm test` with Vitest's default hook timeout. |
| Actual result (before fix) | The RLS and shifts suites timed out in `beforeAll` during migration setup; 34 tests passed and 51 were skipped. The failure was reproduced twice as recorded in the test plan. |
| Expected result | Default test execution completes without hook timeouts or skipped tests. |
| Root cause | PGlite migration setup can take longer than Vitest's default 10-second hook timeout. |
| Resolution | Set `--hookTimeout=60000` in both the `test` and `test:db` scripts in `package.json`. |
| Retest | `npm test`: 85/85 passed. `npm run test:db`: 51/51 passed. |
| Status | Resolved and regression-tested. |

### Non-blocking quality observations

The earlier build emitted a bundle-size advisory (main minified chunk approximately 804 KB), and lint reported 11 warnings. These are recorded observations, not confirmed defects, and were not part of the D-01 fix.

## Defect classification overview

| Classification | Finding | Severity/status |
|---|---|---|
| Test infrastructure / reliability | D-01: default hook timeout made PGlite-backed suites fail or skip tests. | Medium; resolved and retested. |
| Build performance / maintainability | Main JavaScript chunk exceeded Vite's 500 KB advisory threshold. | Advisory only; no functional failure established. |
| Code quality | Lint completed successfully but reported 11 warnings. | Advisory only; no lint error or confirmed defect. |
| End-to-end test coverage | Candidate and mentor authenticated journeys could not be exercised without test accounts and controlled data. | Blocked; follow-up coverage required. |

## Regression testing evidence

After changing the package scripts to use a 60-second hook timeout:

1. Ran the default `npm test` command. Vitest completed all 5 files and all 85 tests passed.
2. Ran `npm run test:db`. Both database test files completed and all 51 tests passed.
3. Confirmed the fix applies to both the general test script and database-only test script.

These runs verify that the timeout adjustment removes the reported setup failure while preserving coverage of the existing unit and PGlite suites. They do not replace the blocked authenticated browser journeys.

## Follow-up actions

1. Provide dedicated candidate and mentor test accounts plus controlled test data to execute TP-25 and TP-26 safely.
2. Consider reducing the production bundle size and addressing lint warnings in a separate maintenance task.
