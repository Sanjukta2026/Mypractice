import dotenv from 'dotenv';
dotenv.config({ path: './config/qa.env' });
import { defineConfig, devices } from '@playwright/test';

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
  timeout: 30000,

  // Assertion timeout
  expect: {
    timeout: 10000
  },

  // Reporting configuration
  reporter: [
    ['list'],
    ['html', { open: 'never' }]
  ],

  // Common browser settings
  use: {
    baseURL: 'https://aws-dev.d1kml4tv5vdsfd.amplifyapp.com/login',

    headless: true,

    screenshot: 'only-on-failure',

    video: 'retain-on-failure',

    trace: 'retain-on-failure'
  },

  // Cross-browser execution
  projects: [

    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] }
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] }
    }

  ]

});
