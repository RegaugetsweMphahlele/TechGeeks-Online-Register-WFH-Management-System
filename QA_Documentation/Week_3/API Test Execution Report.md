# Week 3 API Test Execution Report

## Execution status

**Status:** Prepared; live HTTP execution is blocked.
**Reason:** No isolated Supabase test project URL, controlled candidate/mentor accounts, or approval to mutate live data was supplied. The checked-out `.env` was not read and no API request was sent. No API results or screenshots are claimed.

The Postman collection contains prepared requests and assertions. A prepared request is not a passed test. Run the collection against an isolated test project, then replace the blocked records below with the actual response status, response details, and evidence references.

## API execution register

| Test ID | Module | Test description | HTTP method | Endpoint | Expected result | Actual result | Status code | Test status | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| API-01 | Authentication | Sign in with controlled candidate credentials | POST | `/auth/v1/token?grant_type=password` | Successful session with access token and user ID | Not executed; credentials/project not provided | — | BLOCKED | None; no request sent |
| API-02 | Authentication | Reject invalid controlled credentials | POST | `/auth/v1/token?grant_type=password` | Client error; no access token issued | Not executed | — | BLOCKED | None; no request sent |
| API-03 | Candidate | Read own profile | GET | `/rest/v1/profiles?id=eq.{{candidateId}}` | 200; one profile with expected ID and fields | Not executed | — | BLOCKED | None; no request sent |
| API-04 | Candidate | Reject profile read without a valid session | GET | `/rest/v1/profiles?id=eq.{{candidateId}}` | Unauthorized/forbidden response; no profile data | Not executed | — | BLOCKED | None; no request sent |
| API-05 | Candidate | Update own permitted profile fields | PATCH | `/rest/v1/profiles?id=eq.{{candidateId}}` | Successful update limited to full name/phone | Not executed; mutation requires test account | — | BLOCKED | None; no request sent |
| API-06 | Attendance | Retrieve permitted attendance overview | GET | `/rest/v1/attendance_overview?candidate_id=eq.{{candidateId}}` | 200; JSON array restricted by RLS | Not executed | — | BLOCKED | None; no request sent |
| API-07 | Attendance | Candidate check-in with controlled valid coordinates | POST | `/rest/v1/rpc/check_in` | Successful row with ID, candidate, timestamp, and coordinates | Not executed; creates a record | — | BLOCKED | None; no request sent |
| API-08 | Attendance | Reject direct candidate insert to attendance table | POST | `/rest/v1/attendance_records` | Rejected by grants; no row created | Not executed | — | BLOCKED | None; no request sent |
| API-09 | Attendance | Candidate check-out after check-in | POST | `/rest/v1/rpc/check_out` | Successful check-out row | Not executed; depends on API-07 | — | BLOCKED | None; no request sent |
| API-10 | WFH Request | Retrieve visible WFH requests | GET | `/rest/v1/wfh_overview` | 200; JSON array restricted by RLS | Not executed | — | BLOCKED | None; no request sent |
| API-11 | WFH Request | Submit a valid weekday request using controlled data | POST | `/rest/v1/rpc/submit_wfh_request` | Successful pending request with ID and requested date | Not executed; creates a request/notification | — | BLOCKED | None; no request sent |
| API-12 | WFH Request | Reject invalid weekend/date payload | POST | `/rest/v1/rpc/submit_wfh_request` | Client error; no request created | Not executed | — | BLOCKED | None; no request sent |
| API-13 | WFH Request | Reject duplicate active request | POST | `/rest/v1/rpc/submit_wfh_request` | Client error; existing request unchanged | Not executed; requires controlled existing request | — | BLOCKED | None; no request sent |
| API-14 | Mentor | Assigned mentor decides a controlled request | POST | `/rest/v1/rpc/decide_wfh_request` | Successful decision; request no longer pending | Not executed; creates audit/notification records | — | BLOCKED | None; no request sent |
| API-15 | Mentor | Reject cross-candidate or candidate decision attempt | POST | `/rest/v1/rpc/decide_wfh_request` | Authorization error; request unchanged | Not executed | — | BLOCKED | None; no request sent |
| API-16 | Shift Management | Read schedule | GET | `/rest/v1/shift_schedule` | 200; schedule fields have expected types | Not executed | — | BLOCKED | None; no request sent |
| API-17 | Shift Management | Start/end a candidate break | POST | `/rest/v1/rpc/start_break`, `/rest/v1/rpc/end_break` | Successful state transition for a controlled active shift | Not executed; mutates a shift | — | BLOCKED | None; no request sent |
| API-18 | Shift Management | Submit candidate progress report | POST | `/rest/v1/rpc/submit_progress_report` | Successful report for current controlled shift | Not executed; mutates test data | — | BLOCKED | None; no request sent |
| API-19 | Shift Management | Read progress, corrections, reviews | GET | `/rest/v1/progress_reports`, `/rest/v1/correction_overview`, `/rest/v1/attendance_reviews` | 200; visible rows limited by RLS | Not executed | — | BLOCKED | None; no request sent |
| API-20 | Shift Management | Assigned mentor records a review/correction | POST | `/rest/v1/attendance_reviews`, `/rest/v1/rpc/correct_shift`, `/rest/v1/rpc/correct_break` | Successful authorized write with audit data | Not executed; writes audit/notification data | — | BLOCKED | None; no request sent |
| API-21 | Notifications | Read and mark own notifications read | GET, PATCH | `/rest/v1/notifications` | GET returns own notifications; PATCH updates only unread own rows | Not executed; PATCH mutates test data | — | BLOCKED | None; no request sent |
| API-22 | Authentication | Update password for controlled test account | PUT | `/auth/v1/user` | Auth success response; controlled test account can authenticate with new password | Not executed; password-changing side effect | — | BLOCKED | None; no request sent |
| API-23 | API method support | Inspect PUT/DELETE support for application data resources | PUT, DELETE | PostgREST resources | No app-level PUT/DELETE flow identified; do not send potentially destructive requests | Source review confirmed PostgREST profile update uses PATCH; only Auth password update uses PUT; no ordinary-user DELETE grant was found | N/A | PASS - source review only | Source references in API Testing Plan; no HTTP request sent |
| API-24 | Authentication | Sign out controlled test session | POST | `/auth/v1/logout` | Successful response; session invalidated | Not executed | — | BLOCKED | None; no request sent |
| API-25 | Authentication | Request password recovery for controlled account | POST | `/auth/v1/recover` | Request accepted without disclosing whether account exists; email goes only to controlled inbox | Not executed; email side effect intentionally avoided | — | BLOCKED | None; no request sent |
| API-26 | Mentor | List assigned candidate profiles | GET | `/rest/v1/profiles?role=eq.candidate` | 200 JSON array containing only assigned candidates | Not executed | — | BLOCKED | None; no request sent |

## Result summary

- Executed HTTP requests: **0**
- PASS: **1** (source review only; not an HTTP execution)
- FAIL: **0**
- BLOCKED / not run: **25**
- Confirmed API defects: **0 identified** (not evidence that the API is defect-free)

## Browser automation register

The public Cypress browser suite was executed: 6 tests passed and two credential-dependent candidate tests are pending. See [Cypress Automation Report.md](Cypress%20Automation%20Report.md).

| Test ID | Test | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|
| WEB-01 | Signed-out visit to `/` | Redirect to `/login` and show sign-in page | Redirected to `/login`; heading visible | — | PASS | `cypress-run.txt` |
| WEB-02 | Inspect sign-in fields | Email and password inputs have correct types | Email and password inputs visible with expected types | — | PASS | `cypress-run.txt` |
| WEB-03 | Submit empty sign-in form | Required errors; no Auth request | Both required errors visible; no request observed | — | PASS | `cypress-run.txt` |
| WEB-04 | Submit malformed email | Inline validation; no Auth request | Email validation visible; no request observed | — | PASS | `cypress-run.txt` |
| WEB-05 | Toggle password visibility | Input toggles between password/text | Visibility toggled both ways and retained value | — | PASS | `cypress-run.txt` |
| WEB-06 | Follow password reset and return | Recovery page opens and link returns to sign-in | Both route transitions observed | — | PASS | `cypress-run.txt` |
| WEB-07 | Navigate from candidate dashboard to WFH requests | Authenticated candidate can open the WFH route from the dashboard | Pending; candidate test credentials/ID not supplied | N/A | BLOCKED/PENDING | None; no candidate login attempted |
| WEB-08 | Candidate WFH validation | Invalid “Other” details show a field error and do not call the RPC | Pending; candidate test credentials/ID not supplied | N/A | BLOCKED/PENDING | None; no candidate login attempted |

Final Cypress summary: 6 passing, 2 pending, 0 failing. Cypress 16 initially reported use of removed `Cypress.env()` in the test harness; the spec was updated to use `cy.env()` before the final passing run.
