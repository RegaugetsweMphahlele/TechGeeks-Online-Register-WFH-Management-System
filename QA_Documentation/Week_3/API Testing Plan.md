# Week 3 API Testing Plan

## Project and environment

- **Project:** CAPACITI Online Register & Work-From-Home Management System
- **Team:** The Tech Geeks
- **Frontend:** React 19 single-page application, built and served by Vite; React Router provides browser routes.
- **Backend:** Supabase Auth and Supabase-hosted PostgreSQL. The frontend calls Supabase Auth and PostgREST through `@supabase/supabase-js`.
- **Deployment:** Vercel serves the static Vite build. The Vercel configuration contains no custom API function routes.
- **Test tools:** Postman collection and environment template in this folder. API calls in this plan are prepared but have not been sent to a live Supabase project.
- **Safety:** Use only an isolated Supabase test project and test candidate/mentor identities. Do not use production accounts, production records, service-role keys, or real personal data.

## Architecture findings

The `src/api/` directory contains frontend data-access wrappers, not a server-side REST API. There are no custom `/api/*` endpoints. The browser uses:

- Supabase Auth (`/auth/v1/...`) for password sign-in, sign-out, password recovery, and password changes.
- Supabase PostgREST (`/rest/v1/...`) for database tables and views.
- PostgREST RPC (`POST /rest/v1/rpc/<function>`) for attendance, WFH, and shift workflow operations.
- PostgreSQL row-level security (RLS), column grants, and RPC authorization to enforce candidate/mentor permissions.

The app's configured Supabase project URL and publishable/anon key are read from `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`). Their values are intentionally not included here. Do not use a service-role key in Postman.

The browser also uses OpenStreetMap tile and Nominatim reverse-geocoding services for maps/location labels. These are third-party integrations, not application data API endpoints.

## Resources and operations verified from source

| Area | Resource / endpoint path | Supported method and operation |
|---|---|---|
| Authentication | `/auth/v1/token?grant_type=password` | `POST` password sign-in |
| Authentication | `/auth/v1/logout` | `POST` sign-out |
| Authentication | `/auth/v1/recover` | `POST` password-recovery email; only use a controlled test address |
| Authentication | `/auth/v1/user` | `PUT` password update for the authenticated user; only use a controlled test account |
| Candidate profile | `/rest/v1/profiles?id=eq.<candidateId>` | `GET` profile; `PATCH` allowed profile fields (`full_name`, `phone`) |
| Candidate/Mentor profiles | `/rest/v1/profiles?role=eq.candidate` | `GET`; RLS limits visibility |
| Attendance | `/rest/v1/attendance_overview` | `GET`; RLS limits records to the candidate or assigned mentor |
| Attendance | `/rest/v1/rpc/check_in` | `POST`; candidate check-in; current function requires valid latitude and longitude |
| Attendance | `/rest/v1/rpc/check_out` | `POST`; candidate check-out |
| WFH requests | `/rest/v1/wfh_overview` | `GET`; RLS limits visibility |
| WFH requests | `/rest/v1/rpc/submit_wfh_request` | `POST`; candidate request with date, reason, optional details/location |
| WFH decisions | `/rest/v1/rpc/decide_wfh_request` | `POST`; assigned mentor approves/rejects; rejection needs a comment |
| Shift schedule | `/rest/v1/shift_schedule` | `GET` |
| Breaks | `/rest/v1/rpc/start_break`, `/rest/v1/rpc/end_break` | `POST`; candidate break lifecycle |
| Shift progress | `/rest/v1/rpc/submit_progress_report` | `POST`; candidate upserts today's progress after clock-in |
| Shift data | `/rest/v1/progress_reports`, `/rest/v1/correction_overview`, `/rest/v1/attendance_reviews` | `GET`; authorized visibility is controlled by RLS |
| Shift review | `/rest/v1/attendance_reviews` | `POST` insert for an assigned candidate by a mentor |
| Shift correction | `/rest/v1/rpc/correct_shift`, `/rest/v1/rpc/correct_break` | `POST`; assigned mentor correction with reason |
| Notifications | `/rest/v1/notifications` | `GET`; `PATCH` own unread `read_at` values |

`attendance_records`, `wfh_requests`, and shift/break tables are not direct candidate write APIs. The application uses security-definer RPCs for protected state transitions. The migrations grant no ordinary `DELETE` operation to authenticated users for these resources. `PUT` is used by the Supabase Auth password update operation; the app's PostgREST profile update uses `PATCH`. The app does not expose a candidate/mentor delete flow.

Signup is not exposed as a user-facing route in the app. A database trigger creates a candidate profile when an Auth user is provisioned. Mentor roles and candidate/mentor assignments are provisioned by trusted administration, not candidate signup metadata.

## Database objects in scope

Tables: `profiles`, `attendance_records`, `wfh_requests`, `audit_logs`, `notifications`, `shift_schedule`, `shift_breaks`, `attendance_corrections`, `attendance_reviews`, and `progress_reports`.

Views: `attendance_overview`, `wfh_overview`, and `correction_overview`.

Workflow RPCs: `check_in`, `check_out`, `submit_wfh_request`, `decide_wfh_request`, `start_break`, `end_break`, `submit_progress_report`, `correct_shift`, and `correct_break`.

## Objectives and scope

1. Validate successful authentication and role-authorized reads using isolated test identities.
2. Verify JSON response format, status codes, required data, and relevant response headers.
3. Exercise supported POST and PATCH operations only with controlled test records.
4. Verify negative cases: missing/invalid authentication, restricted direct table writes, invalid WFH dates, duplicate requests, and unauthorized cross-candidate access.
5. Document unsupported methods rather than attempting destructive operations.
6. Preserve request/response evidence only after actual execution; never represent prepared requests as test results.

Out of scope until a dedicated test project and test credentials are supplied: real user data, email delivery to uncontrolled addresses, production writes, production deletion, and service-role operations.

## Response expectations

| Case | Expected response |
|---|---|
| Successful PostgREST `GET`, RPC, or returned representation | Usually `200`; confirm the actual response for the configured Supabase version and request preferences. |
| Successful PostgREST insert with representation | Usually `201`; RPC functions returning a row commonly return `200`. |
| Successful Auth sign-in or recovery request | Auth success response; validate the actual endpoint response and fields. |
| Successful Auth sign-out | Auth success response; validate the actual response (commonly `204`). |
| Successful PostgREST `PATCH` | `200` with representation, or `204` when requesting minimal return. |
| Invalid credentials/invalid request | Client error from the relevant Supabase service; record actual status and error JSON rather than assuming a universal code. |
| Missing/invalid token or RLS denial | Unauthorized/forbidden response from Supabase; record actual status and body for the configured project. |
| Direct write to protected table | Rejected by table grants/RLS; no data should be created or changed. |
| PUT/DELETE on application resources | Do not test by mutation. No application write flow grants ordinary DELETE; use the documented Auth PUT only for a test account. |

## Test data and execution instructions

1. Create/use an isolated Supabase test project with migrations applied in order.
2. Provision one active candidate and one active mentor assigned to that candidate.
3. Enter only the test project URL and publishable key in a local Postman environment; enter credentials and IDs for those test accounts.
4. Sign in with the candidate or mentor to populate `accessToken`.
5. Run read-only requests first. Run mutation requests only when test data, dates, and side effects are controlled.
6. Export Postman results and save genuine screenshots/output under `Evidence/`. Never save tokens or unredacted personal information.

The Postman requests and assertions are in `TechGeeks_API_Testing.postman_collection.json`; placeholder variables are in `TechGeeks_API_Environment.postman_environment.json`.
