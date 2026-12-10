# Week 3 Cypress Automation Report

## Assessment

Cypress is suitable for the app's browser-facing flows: it is a React/Vite SPA with stable routes and HTML form controls. Cypress was added as a development dependency after approval. The existing project also uses Vitest for unit and PGlite tests.

## Installation and implementation

Approval to install Cypress was received on 2026-12-10. Cypress `16.5.1` was installed and the binary was verified. The E2E config and browser spec are:

- `cypress.config.js`
- `cypress/e2e/public-flows.cy.js`

The public browser spec covers signed-out redirect, login input semantics, empty/malformed login validation without an auth request, password visibility, and password recovery navigation. Candidate dashboard navigation and WFH validation tests are conditionally enabled only when the local Cypress environment has `CANDIDATE_EMAIL`, `CANDIDATE_PASSWORD`, and `CANDIDATE_ID`; reads are intercepted and invalid WFH input must not call the submit RPC.

Installation commands:

```powershell
npm install --save-dev cypress
npx cypress install
```

## Running the browser tests

1. Start the local app in one terminal with `npm run dev -- --host 127.0.0.1 --port 5173`.
2. In another terminal, run `npm run test:e2e -- --browser chrome`.
3. The public tests run without credentials. The two candidate-specific tests remain pending unless `CYPRESS_CANDIDATE_EMAIL`, `CYPRESS_CANDIDATE_PASSWORD`, and `CYPRESS_CANDIDATE_ID` are set in that local terminal for a controlled test account. Do not write those values into tracked files or share them in chat.

## Execution results

| Area | Result |
|---|---|
| Cypress installation/configuration | PASS — Cypress 16.5.1 and binary verified |
| Public browser flows | PASS — 6 passed: root redirect, login semantics, empty/malformed validation without requests, password visibility, and reset navigation |
| Candidate dashboard/WFH flows | BLOCKED/PENDING — two tests pending because no local candidate test credentials/ID were provided |
| Final Cypress run | PASS — `npm run test:e2e -- --browser chrome`; 6 passing, 2 pending, 0 failing |
| Regression checks | PASS — `npm test` 85/85 tests; `npm run build` succeeded |
| Evidence | Actual final terminal output saved as `Evidence/Terminal_Results/cypress-run.txt`; final run generated no screenshots because no test failed |
| Credentials | No production credentials used or requested |

The first Cypress attempt failed before running cases because Cypress 16 removed `Cypress.env()`. The spec was updated to use `cy.env()` for the optional sensitive test variables, and the final run passed. This was an automation-script compatibility issue, not an application defect.

The final run used headless Chrome 158. Cypress screenshot-on-failure is configured under `Evidence/Cypress_Execution/screenshots/`; video capture is disabled. Credentials must remain in local environment variables, never in the repository.

The npm install audit reported two high-severity dependency findings: direct `react-router-dom` and transitive `react-router`. These packages were already application dependencies and their versions were not changed during Cypress installation. No broad `npm audit fix` was run; triage this separately.
