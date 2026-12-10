describe('Public authentication flows', () => {
  it('loads the application and redirects a signed-out visitor to sign in', () => {
    cy.visit('/')
    cy.location('pathname').should('eq', '/login')
    cy.contains('h1', 'Sign in').should('be.visible')
  })

  it('shows the expected login input semantics', () => {
    cy.visit('/login')
    cy.get('input[type="email"]').should('be.visible')
    cy.get('input[type="password"]').should('be.visible')
  })

  it('shows required-field errors without sending an auth request', () => {
    let authCalls = 0
    cy.intercept('POST', '**/auth/v1/token*', (request) => {
      authCalls += 1
      request.continue()
    })

    cy.visit('/login')
    cy.contains('button', 'Sign in').click()
    cy.contains('Email is required').should('be.visible')
    cy.contains('Password is required').should('be.visible')
    cy.then(() => expect(authCalls).to.equal(0))
  })

  it('validates malformed email without sending an auth request', () => {
    let authCalls = 0
    cy.intercept('POST', '**/auth/v1/token*', (request) => {
      authCalls += 1
      request.continue()
    })

    cy.visit('/login')
    cy.get('input[type="email"]').type('not-an-email')
    cy.get('input[type="password"]').type('not-a-real-password')
    cy.contains('button', 'Sign in').click()
    cy.contains('Enter a valid email address').should('be.visible')
    cy.then(() => expect(authCalls).to.equal(0))
  })

  it('toggles password visibility', () => {
    cy.visit('/login')
    cy.get('input[type="password"]').type('sample-password')
    cy.get('button[aria-label="Show password"]').click()
    cy.get('input[type="text"]').should('have.value', 'sample-password')
    cy.get('button[aria-label="Hide password"]').click()
    cy.get('input[type="password"]').should('have.value', 'sample-password')
  })

  it('navigates to password recovery and back to sign in', () => {
    cy.visit('/login')
    cy.contains('a', 'Forgot password?').click()
    cy.location('pathname').should('eq', '/forgot-password')
    cy.contains('h1', 'Reset your password').should('be.visible')
    cy.contains('a', 'Back to sign in').click()
    cy.location('pathname').should('eq', '/login')
  })
})

function stubCandidateReadApis(credentials) {
  const profile = {
    id: credentials.CANDIDATE_ID,
    full_name: 'Cypress Candidate',
    email: credentials.CANDIDATE_EMAIL,
    role: 'candidate',
    status: 'active',
  }

  cy.intercept('**/rest/v1/profiles*', { statusCode: 200, body: profile })
  cy.intercept('**/rest/v1/attendance_overview*', {
    statusCode: 200,
    body: [],
    headers: { 'content-range': '*/0', 'content-type': 'application/json' },
  })
  cy.intercept('**/rest/v1/wfh_overview*', {
    statusCode: 200,
    body: [],
    headers: { 'content-range': '*/0', 'content-type': 'application/json' },
  })
  cy.intercept('**/rest/v1/notifications*', { statusCode: 200, body: [] })
}

function signInAsCandidate(credentials) {
  cy.visit('/login')
  cy.get('input[type="email"]').type(credentials.CANDIDATE_EMAIL)
  cy.get('input[type="password"]').type(credentials.CANDIDATE_PASSWORD, { log: false })
  cy.contains('button', 'Sign in').click()
  cy.location('pathname').should('eq', '/candidate')
}

describe('Candidate WFH validation', function () {
  let credentials

  before(function () {
    return cy.env(['CANDIDATE_EMAIL', 'CANDIDATE_PASSWORD', 'CANDIDATE_ID']).then((env) => {
      credentials = env
      if (!env.CANDIDATE_EMAIL || !env.CANDIDATE_PASSWORD || !env.CANDIDATE_ID) this.skip()
    })
  })

  it('navigates from the candidate dashboard to WFH requests', () => {
    stubCandidateReadApis(credentials)
    signInAsCandidate(credentials)
    cy.get('main h1').should('be.visible')
    cy.contains('a', 'WFH Requests').click()
    cy.location('pathname').should('eq', '/candidate/wfh')
    cy.contains('h1', 'WFH requests').should('be.visible')
  })

  it('validates WFH form details without submitting an API request', () => {
    let submitCalls = 0
    stubCandidateReadApis(credentials)
    cy.intercept('POST', '**/rest/v1/rpc/submit_wfh_request*', (request) => {
      submitCalls += 1
      request.reply({ statusCode: 500, body: { message: 'Unexpected WFH submission' } })
    })

    signInAsCandidate(credentials)
    cy.visit('/candidate/wfh')
    cy.contains('button', 'New WFH Request').click()
    cy.contains('h2', 'New WFH request').should('be.visible')

    const weekday = new Date()
    weekday.setDate(weekday.getDate() + 1)
    while (weekday.getDay() === 0 || weekday.getDay() === 6) weekday.setDate(weekday.getDate() + 1)
    const dateValue = [
      weekday.getFullYear(),
      String(weekday.getMonth() + 1).padStart(2, '0'),
      String(weekday.getDate()).padStart(2, '0'),
    ].join('-')

    cy.get('input[type="date"]').type(dateValue)
    cy.get('select').select('Other')
    cy.get('textarea').type('No')
    cy.contains('button', 'Submit request').click()
    cy.contains('Tell your Tech Champion a bit more (5+ characters)').should('be.visible')
    cy.then(() => expect(submitCalls).to.equal(0))
  })
})
