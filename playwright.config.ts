import os from 'os';
import dotenv from 'dotenv';
dotenv.config({ path: './config/qa.env' });
import { defineConfig, devices } from '@playwright/test';

// Specs that change shared data
const DATA_SPECS = /\.data\.spec\.ts$/;

export default defineConfig({

  // Test folder location
  testDir: './tests',

  // Run tests in parallel
  fullyParallel: true,

  // Fail if test.only is committed in CI
  forbidOnly: !!process.env.CI,

  // Retry failed tests in CI
  retries: process.env.CI ? 2 : 0,

  // Number of parallel workers. The application runs on a shared dev server that slows down and times out when it gets more than a few
  // users at once, so the number is limited (WORKERS=1 for a single user, for example for the tests that change data)
  workers: Number(process.env.WORKERS) || 2,

  // Test execution timeout
  timeout: 120000,

  // Assertion timeout
  expect: {
    timeout: 15000
  },

  // Reporting: the console list, the Playwright HTML report, an Allure report (history, categories, steps, attachments) and JUnit XML for CI tools
  reporter: [
    process.env.CI ? ['github'] : ['list'],
    ['html', { open: 'never' }],
    ['allure-playwright', {
      resultsDir: 'allure-results',
      detail: true,
      suiteTitle: false,
      environmentInfo: {
        application: process.env.BASE_URL || 'https://aws-dev.d1kml4tv5vdsfd.amplifyapp.com',
        node: process.version,
        os: `${os.type()} ${os.release()}`,
        workers: String(Number(process.env.WORKERS) || 2),
      },
    }],
    ['junit', { outputFile: 'reports/junit.xml' }],
    // One line per run in reports/history/runs.jsonl: which tests are unstable over many runs (npm run report:flaky)
    ['./reporters/history-reporter.ts'],
  ],

  // Common browser settings
  use: {
    // The application address, without a page: tests open pages by their path
    baseURL: process.env.BASE_URL || 'https://aws-dev.d1kml4tv5vdsfd.amplifyapp.com',

    headless: true,

    screenshot: 'only-on-failure',

    video: 'retain-on-failure',

    trace: 'retain-on-failure',

    // A click or a field that cannot be used within this time is a failure, not a reason to wait for the whole test timeout
    actionTimeout: 15000,

    navigationTimeout: 45000
  },

  // Cross-browser execution.
  // The specs named *.data.spec.ts create, change or delete shared data (users, projects, masters). They run in the "-data" project of a browser,
  // one at a time (npm run test:data), so that the counts and lists the other tests read are not changed under them. All other specs run in parallel.
  projects: [

    { name: 'chromium', testIgnore: DATA_SPECS, use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-data', testMatch: DATA_SPECS, use: { ...devices['Desktop Chrome'] } },

    // Microsoft Edge (the installed browser, Chromium based)
    { name: 'edge', testIgnore: DATA_SPECS, use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'edge-data', testMatch: DATA_SPECS, use: { ...devices['Desktop Edge'], channel: 'msedge' } },

    { name: 'firefox', testIgnore: DATA_SPECS, use: { ...devices['Desktop Firefox'] } },

    { name: 'webkit', testIgnore: DATA_SPECS, use: { ...devices['Desktop Safari'] } }

  ]

});
