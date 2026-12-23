# NForce Sync - Playwright Automation

End-to-end tests for NForce Sync, written with Playwright and TypeScript.

## Setup

1. `npm install`
2. `npx playwright install`
3. Copy `config/qa.env.example` to `config/qa.env` and set `LOGIN_PASSWORD` (the shared QA password, ask the team). The file is git-ignored: never commit it.

Optional environment variables: `BASE_URL` (another environment), `WORKERS` (parallel workers, default 2).

## Commands

| Command | What it runs |
|---|---|
| `npm test` | Every test that does not change data (`@mutating` excluded), Chromium |
| `npm run test:sanity` | The `@sanity` smoke set |
| `npm run test:mutating` | Tests that create, change or delete data, one worker |
| `npm run test:headed` | Chromium with a visible browser |
| `npm run typecheck` | Strict TypeScript check of the whole repo |
| `npm run test:edge` | The non-mutating tests on Microsoft Edge |
| `npm run test:cross-browser` | The non-mutating tests on Chromium and Edge in parallel |
| `npm run test:mutating:edge` | The mutating tests on Edge, one worker |
| `npm run report` | Opens the last Playwright HTML report |
| `npm run report:allure` | Builds and opens the Allure report (needs Java) |

Run `npm run typecheck` before every commit; it has to be clean.

## Reports

Every run writes four reports:

- the console list;
- `playwright-report/` - the Playwright HTML report with traces, screenshots and videos of failures (`npm run report`);
- `allure-results/` - raw data for the Allure report, which shows the suites by feature, the steps of each test, the browser, the environment, retries, and the history of earlier runs (`npm run report:allure`);
- `reports/junit.xml` - JUnit XML for CI tools.

To keep the Allure history between runs, copy `allure-report/history` into `allure-results/history` before generating the new report. Run Chromium and Edge together with `npm run test:cross-browser`; the report shows each test per browser.

## Structure

- `tests/` - specs, one folder per feature (`Sync-N | Verify ...` titles)
- `pages/` - page objects: locators and actions of one page, no assertions about test intent
- `fixtures/` - Playwright fixtures; they chain `test-fixtures` -> `navigation-fixtures` -> feature fixtures
- `test-data/` - JSON with labels, messages and roles; never people, projects or dates of the live system
- `utils/` - shared helpers (dates, text, waits)
- `config/` - `qa.env` (secret, ignored) and `qa.env.example`

## Rules the tests follow

- **No hardcoded live data.** People, projects, categories and counts are read from the application at run time, and every check compares the application with itself (a list with its footer, a dashboard with its source page). Dates are computed from today.
- **Every test cleans up after itself.** Tests that change data are tagged `@mutating`, use names with a QA prefix and a timestamp, and remove what they created in `finally` or in a fixture teardown. Throwaway Employees (`QA Flow ...`) are created and deleted per test by `newEmployee` in `fixtures/flows-fixtures.ts`.
- **No fixed sleeps.** Tests wait for a condition: `expect.poll`, web-first assertions, or `waitForStableText` / `waitUntilStable` for lists the app draws in after it opens.
- **Shared environment.** The tests run against a shared dev server that other people use. The worker count is limited (see `playwright.config.ts`) and tests that change data run on one worker.

## Known limits of the application (the tests allow for them)

- Projects and EOD entries cannot be deleted. The project test leaves one Inactive `QAP...` project per run; Daily Log category tests leave one Inactive `QA Org Category ...` per run.
- The app takes "today" from UTC. Between local midnight and the morning it differs from the local date; tests that depend on it either check both or note the difference as an annotation.
- Lists keep what they fetched when the page was opened: tests reload before they read data another user changed.
- The approvals tests that decide an entry of the Admin account use up one day of it per run and skip when no day is left.
