# Week 3 QA Findings Report

## 1. Executive summary

The application is a React/Vite frontend backed by Supabase Auth, PostgREST, PostgreSQL RPC functions, and row-level security. Source inspection identified the real supported operations and informed a Postman collection with reusable variables and response assertions. No API requests have been executed; live API results are therefore blocked, not passed. Cypress is installed and public browser flows have been tested.

## 2. Introduction to API testing

API testing checks service requests and responses independently of the visual interface. This practical prepares checks for HTTP method, response code, JSON structure, key fields, and authorization. API behavior must be observed against a controlled test environment before reporting a pass or defect.

## 3. API architecture

The application has no custom API server or `/api/*` route handlers. React uses `@supabase/supabase-js` to call:

- Supabase Auth for sign-in, sign-out, password recovery, and authenticated password changes.
- Supabase PostgREST table/view resources for reads and permitted updates.
- PostgREST RPC endpoints for protected attendance, WFH, and shift workflows.

Postgres RLS, grants, and RPC checks enforce candidate/mentor boundaries. Vercel serves the static Vite app. The API inventory and method limitations are detailed in [API Testing Plan.md](API%20Testing%20Plan.md).

## 4. Testing scope

Prepared scope covers authentication, candidate and mentor profiles, attendance, WFH requests/decisions, shifts/breaks, progress/reviews/corrections, notifications, and negative authorization/validation cases. Database state-changing operations are restricted to an isolated test project and controlled identities. No production data is in scope.

## 5. Postman testing results

The collection and environment template are prepared. **No HTTP requests were sent** because no dedicated test project or accounts were supplied and the workspace `.env` was intentionally not read. The execution report contains 26 cases: 25 are BLOCKED/not run, and one passed source inspection only. No HTTP status codes or response bodies are fabricated.

## 6. Positive API testing

Prepared positive requests include authenticated profile/attendance/WFH/shift reads, candidate check-in/out, WFH submission, and mentor decisions/reviews. Mutating requests require test identities and controlled seed data. No positive API result is claimed.

## 7. Negative API testing

Prepared negative coverage includes invalid credentials, missing/invalid authentication, direct writes to protected attendance rows, invalid WFH dates, duplicates, and cross-candidate decisions. These checks are not yet executed. Destructive requests are not sent.

## 8. HTTP response validation

Postman scripts check the actual status for each prepared positive request, JSON content where expected, and required fields. Negative scripts assert rejection and an error structure rather than claiming an unobserved API code. Actual status behavior must be recorded during test-project execution. `PUT` is used by Supabase Auth for password update; ordinary profile changes use `PATCH`. No app-supported `DELETE` flow was found.

## 9. Cypress automation

Cypress is installed and the public-flow spec ran with 6 passing and 2 credential-dependent candidate tests pending; no browser test failed in the final run. Candidate dashboard/WFH checks require a dedicated local test account. `npm audit` reported two high-severity advisories affecting `react-router` (transitively used by the direct `react-router-dom` dependency), for versions `>=7.0.0 <7.18.5`: GHSA-2rq8-3rm6-2w8f (unauthenticated denial of service in SSR document rendering) and GHSA-qhgm-jj2j-75wj (prototype pollution in the vendored turbo-stream deserializer). They were not changed as part of this testing task and need separate dependency triage. See [Cypress Automation Report.md](Cypress%20Automation%20Report.md).

## 10. Defects identified

No API defect is confirmed because zero HTTP calls were run. The previously resolved Week 2 D-01 concerned test-runner timeout behavior, not an API defect. See [API Defect Register.md](API%20Defect%20Register.md).

## 11. Testing limitations

- No isolated Supabase test URL or dedicated candidate/mentor identities were provided.
- Live API mutations and outbound password-reset email were not triggered.
- Candidate-only dashboard and WFH browser tests await local test credentials.
- No request/response screenshots or exports exist yet.
- Source inspection describes intended/configured behavior; it does not prove a deployed backend matches the migrations.

## 12. Recommendations

1. Provision an isolated Supabase test project with current migrations and seeded candidate/mentor identities.
2. Populate a local Postman environment with project URL, publishable key, test credentials, and record IDs; never commit populated values.
3. Execute read-only API cases first, then controlled mutations, and attach redacted Postman output.
4. Provide local candidate credentials to run the two pending authenticated Cypress tests; keep them out of source control.
5. Triage the two high-severity React Router advisories (GHSA-2rq8-3rm6-2w8f and GHSA-qhgm-jj2j-75wj) separately.
6. Add API defects only when actual, repeatable evidence shows expected behavior was not met.

## 13. Conclusion

Week 3 source inspection and Cypress public-flow automation are complete. The Postman collection and documentation provide an evidence-based starting point, but actual API execution and two authenticated browser cases remain blocked. No live API results are claimed.

## Running the prepared work

1. Import `TechGeeks_API_Testing.postman_collection.json` into Postman.
2. Import `TechGeeks_API_Environment.postman_environment.json`.
3. Duplicate the template locally and fill only isolated test-project values. Do not export the populated environment.
4. Follow the safety and sequencing instructions in [API Testing Plan.md](API%20Testing%20Plan.md).
5. Save genuine, redacted output in `Evidence/` and update the execution report with observed results.
6. For Cypress, wait for approval and then follow [Cypress Automation Report.md](Cypress%20Automation%20Report.md).

## Repository structure

```text
QA_Documentation/
└── Week_3/
    ├── API Testing Plan.md
    ├── API Test Execution Report.md
    ├── API Defect Register.md
    ├── Cypress Automation Report.md
    ├── Week 3 QA Findings Report.md
    ├── TechGeeks_API_Testing.postman_collection.json
    ├── TechGeeks_API_Environment.postman_environment.json
    └── Evidence/
        ├── API_Response_Validation/
        ├── Cypress_Execution/
        ├── Postman_Failed_Requests/
        ├── Postman_Successful_Requests/
        └── Terminal_Results/
```
