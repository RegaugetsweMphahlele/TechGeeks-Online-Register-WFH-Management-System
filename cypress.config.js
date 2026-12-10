import { defineConfig } from 'cypress'
import { resolve } from 'node:path'

export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL || 'http://127.0.0.1:5173',
    specPattern: 'cypress/e2e/**/*.cy.js',
    supportFile: false,
    screenshotsFolder: resolve('QA_Documentation', 'Week_3', 'Evidence', 'Cypress_Execution', 'screenshots'),
    videosFolder: resolve('QA_Documentation', 'Week_3', 'Evidence', 'Cypress_Execution', 'videos'),
    video: false,
    screenshotOnRunFailure: true,
  },
})
