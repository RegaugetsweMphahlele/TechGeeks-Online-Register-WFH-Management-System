# Web Application Test Plan and Initial Results

**Application:** CAPACITI Online Register & WFH  
**Execution date:** 2026-12-02 (SAST, UTC+02:00)  
**Environment:** Windows, Node.js v26.1.0, npm 11.13.0; local Vite at `http://127.0.0.1:5173`; Chromium-based integrated browser; local PGlite for database/migration tests.

## Scope and approach

This initial pass covers guest-facing routes and form validation in the browser, plus the existing unit and PGlite database suites. Database tests exercise migrations, RPC rules and row-level security using test identities. No production data was changed.

Authenticated journeys (successful sign-in, candidate/mentor dashboards, attendance submission, WFH decisions and in-app notifications) were not run end-to-end: no dedicated test user credentials were available. Forgot-password submission with a valid address was also not sent, to avoid sending an email to an uncontrolled account. These remain follow-up coverage.

**Entry criteria:** application starts locally; dependencies are already installed.  
**Exit criteria:** execute the planned cases where test data/access permit; record outcomes and defects.  
**Status meanings:** PASS = observed expected result; FAIL = expected result not met; BLOCKED = cannot safely execute in this environment.

## Test plan

| ID | Scenario and procedure | Expected result |
|---|---|---|
| TP-01 | Open `/` in a signed-out browser. | Redirects to the sign-in page. |
| TP-02 | Submit sign-in with both fields empty. | Required-field messages appear; no sign-in request is made. |
| TP-03 | Submit sign-in with malformed email and a non-empty password. | Email validation appears; form stays on sign-in. |
| TP-04 | Toggle password visibility on and back off. | Password input changes between masked and visible. |
| TP-05 | Inspect sign-in field semantics. | Email input uses email type; password input is masked by default. |
| TP-06 | Follow “Forgot password?” from sign-in. | Password reset request page opens. |
| TP-07 | Submit malformed email on password reset request page. | Inline validation appears and no request is sent. |
| TP-08 | Use “Back to sign in” on password reset request page. | Returns to sign-in. |
| TP-09 | Open `/reset-password` without a recovery session. | Expired/invalid-link state and recovery action are shown. |
| TP-10 | Open `/candidate` while signed out. | Redirects to sign-in. |
| TP-11 | Open `/mentor` while signed out. | Redirects to sign-in. |
| TP-12 | Open a non-existent route. | Not-found page is shown. |
| TP-13 | Open `/unauthorized`. | Access-denied explanation and sign-in link are shown. |
| TP-14 | Run time/date helper tests across SAST midnight and week boundaries. | Dates and times are calculated in SAST; week starts Monday. |
| TP-15 | Run WFH validation tests for valid weekday, past/weekend/far-future dates, invalid reason and short “Other” details. | Valid request passes; invalid values are rejected with field errors. |
| TP-16 | Run location tests for successful reverse geocoding, lookup failure, permission/timeout errors and out-of-range coordinates. | Coordinates are preserved if lookup fails; invalid coordinates and device failures are reported. |
| TP-17 | Run CSV report tests with quotes, commas, newlines and formula-like input. | Output is escaped and formula content neutralized; report fields are present. |
| TP-18 | Run shift schedule, status, action and totals tests, including open breaks and completed shifts. | Schedule arithmetic is correct; invalid or unavailable actions are not offered. |
| TP-19 | Run profile/RLS tests for signup role assignment, candidate field edits and candidate/mentor visibility. | Signup cannot self-assign mentor role; users see only permitted profiles and cannot change protected fields. |
| TP-20 | Run attendance RPC/RLS tests for check-in/out order, duplicates, direct writes, role access and coordinates. | Invalid operations are rejected; only permitted users can access records. |
| TP-21 | Run WFH request/decision tests for duplicate/past/weekend requests, rejection comments and decision permissions. | Rules are enforced; rejection requires a comment and a decision cannot be overwritten. |
| TP-22 | Run shift database tests for clock-in, breaks, clock-out, access controls and progress updates. | Server rules enforce valid transitions and authorized access; recorded times and summary flags are consistent. |
| TP-23 | Run correction and review tests for reason requirements, permissions, audit trail and candidate notice. | Unauthorized or reasonless corrections are rejected; permitted corrections are recorded and audited. |
| TP-24 | Run learning demo tests for candidate/course data and progress updates. | Course state changes update progress consistently. |
| TP-25 | Sign in with a valid candidate and complete an attendance journey. | Candidate lands on the correct dashboard and attendance/location persists. |
| TP-26 | Sign in as a mentor and review/decide a WFH request. | Mentor sees assigned candidates only; decision and notification persist. |

## Test execution records

| ID | Result | Execution record |
|---|---|---|
| TP-01 | PASS | Browser opened `/`; URL resolved to `/login`. |
| TP-02 | PASS | Empty sign-in submission showed “Email is required” and “Password is required”. |
| TP-03 | PASS | Malformed email showed “Enter a valid email address”; remained on `/login`. |
| TP-04 | PASS | Show/hide controls changed the password input type as expected. |
| TP-05 | PASS | Browser inspection confirmed email input type `email` and password input type `password`. |
| TP-06 | PASS | “Forgot password?” opened `/forgot-password`. |
| TP-07 | PASS | Malformed reset email was rejected inline; no request was submitted. |
| TP-08 | PASS | “Back to sign in” returned to `/login`. |
| TP-09 | PASS | `/reset-password` without a session displayed “Link expired”. |
| TP-10 | PASS | Signed-out visit to `/candidate` redirected to `/login`. |
| TP-11 | PASS | Signed-out visit to `/mentor` redirected to `/login`. |
| TP-12 | PASS | Unknown route displayed “Page not found”. |
| TP-13 | PASS | `/unauthorized` displayed the access explanation and sign-in link. |
| TP-14 | PASS | Covered by [src/lib/lib.test.js](src/lib/lib.test.js); date, timezone and week-boundary assertions passed. |
| TP-15 | PASS | Covered by [src/lib/lib.test.js](src/lib/lib.test.js); WFH validation scenarios passed. |
| TP-16 | PASS | Covered by [src/lib/lib.test.js](src/lib/lib.test.js); location success/failure and invalid-coordinate assertions passed. |
| TP-17 | PASS | Covered by [src/lib/lib.test.js](src/lib/lib.test.js); CSV escaping, formula neutralization and report output assertions passed. |
| TP-18 | PASS | Covered by [src/lib/shifts.test.js](src/lib/shifts.test.js); schedule, state, actions, flags, totals and weekly summary assertions passed. |
| TP-19 | PASS | [supabase/tests/rls.test.js](supabase/tests/rls.test.js); profile role, protected fields and visibility assertions passed. |
| TP-20 | PASS | [supabase/tests/rls.test.js](supabase/tests/rls.test.js); attendance RPC, role, access and coordinate assertions passed. |
| TP-21 | PASS | [supabase/tests/rls.test.js](supabase/tests/rls.test.js); request, authorization and decision assertions passed. |
| TP-22 | PASS | [supabase/tests/shifts.test.js](supabase/tests/shifts.test.js); shift lifecycle, breaks, access and progress assertions passed. |
| TP-23 | PASS | [supabase/tests/shifts.test.js](supabase/tests/shifts.test.js); correction, authorization, audit and review assertions passed. |
| TP-24 | PASS | [src/lib/mentorLearningDemo.test.js](src/lib/mentorLearningDemo.test.js); data and progress-update assertions passed. |
| TP-25 | BLOCKED | No dedicated candidate test account available; no live attendance or location data submitted. |
| TP-26 | BLOCKED | No dedicated mentor test account or controlled request data available; no live decision/email/notification triggered. |

### Supporting command results

| Command | Result | Notes |
|---|---|---|
| `npm test` | FAIL | Reproduced twice. The RLS and shifts suites each timed out in `beforeAll` at the default 10-second hook timeout; 34 tests passed and 51 were skipped. See defect D-01. |
| `npm test -- --hookTimeout=60000` | PASS | All 5 test files passed; 85/85 tests passed. |
| `npm run build` | PASS | Production build completed. Vite emitted a non-blocking warning that the main minified JS chunk is about 804 KB (above the 500 KB advisory threshold). |
| `npm run lint` | PASS with warnings | Exit code 0; lint reported 11 warnings (10 fast-refresh export warnings and one set-state-in-effect warning). |

## Initial defect log

| ID | Severity | Summary | Evidence / impact | Status |
|---|---|---|---|---|
| D-01 | Medium | Default test command times out during database migration setup. | `npm test` reproducibly times out at the 10-second `beforeAll` hook in [supabase/tests/rls.test.js](supabase/tests/rls.test.js) and [supabase/tests/shifts.test.js](supabase/tests/shifts.test.js), leaving 51 tests skipped. Raising the hook timeout to 60 seconds passes all 85 tests. This makes the documented/default test command fail and prevents reliable default CI coverage. | Open |

**Suggested follow-up:** configure an appropriate migration setup timeout for the database test suites (or reduce setup time), then verify the unmodified `npm test` command passes without skipped tests. The build-size and lint warnings above are recorded as non-blocking observations, not confirmed defects.
