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
| `npm test` | The tests that only read data, in parallel, on Chromium |
| `npm run test:data` | The tests that create, change or delete data (`*.data.spec.ts`), one at a time |
| `npm run test:regression` | Everything: `npm test` and then `npm run test:data` |
| `npm run test:smoke` | The `@smoke` set: the logins of every role and the menu (about a minute) |
| `npm run test:sanity` | The `@sanity` set: the main page of every area |
| `npm run test:headed` | Chromium with a visible browser |
| `npm run typecheck` | Strict TypeScript check of the whole repo |
| `npm run lint` | ESLint with the Playwright rules (`npm run lint:fix` fixes what is safe) |
| `npm run check` | Type check and lint together; run before every commit |
| `npm run test:edge` | The read-only tests on Microsoft Edge |
| `npm run test:cross-browser` | The read-only tests on Chromium and Edge in parallel |
| `npm run test:edge:data` | The data-changing tests on Edge, one at a time |
| `npm run report` | Opens the last Playwright HTML report |
| `npm run report:allure` | Builds and opens the Allure report (needs Java) |
| `npm run report:flaky` | Which tests were unstable over the last runs (`-- --runs 50` for more runs) |

Run `npm run check` before every commit; it has to be clean.

## Pre-commit hook

`npm install` sets up a Git hook (Husky). Before every commit it runs ESLint on the staged files and the type check of the whole repo: a commit with an error in either is refused. Fix the error and commit again; do not skip the hook.

## Lint rules

ESLint runs the type-aware TypeScript rules and the Playwright plugin. The ones that guard stability are errors:

- no forgotten `await` on a promise (`no-floating-promises`, `missing-playwright-await`);
- no fixed `waitForTimeout` and no `networkidle`: wait for a condition (`waitUntilStable`, `waitForStableText`, `expect.poll`);
- no `{ force: true }` clicks, no `.only`;
- read values with the retrying assertions (`toHaveText`, `toHaveValue`, `toHaveCount`) instead of reading once and comparing;
- no unused imports or variables.

A rule is switched off for one line only with a comment that says why (`// eslint-disable-next-line <rule> -- <reason>`). TypeScript is kept at 6.0 because `typescript-eslint` does not support 7 yet; move it up when it does.

## Tags

Every test is tagged by the suite it belongs to, and a test carries every tag that applies:

- `@smoke` - the quickest check that the application is up and every role can sign in;
- `@sanity` - the main page of each area;
- `@regression` - every test.

Run a set with `npm run test:smoke`, `npm run test:sanity` or `npm run test:regression`. A spec that creates, changes or deletes shared data is named `<name>.data.spec.ts`: Playwright runs these in separate projects (`chromium-data`, `edge-data`) and the scripts run them with one worker.

## Reports

Every run writes four reports:

- the console list;
- `playwright-report/` - the Playwright HTML report with traces, screenshots and videos of failures (`npm run report`);
- `allure-results/` - raw data for the Allure report, which shows the suites by feature, the steps of each test, the browser, the environment, retries, and the history of earlier runs (`npm run report:allure`);
- `reports/junit.xml` - JUnit XML for CI tools.

`npm run report:allure` carries the history of the report before into the new one, so the trend and the tests that came and went keep growing from run to run. ## Flaky-test history

Every run adds one line to `reports/history/runs.jsonl`: the outcome of each test (passed, failed, flaky after a retry or skipped), its attempts and its duration. `npm run report:flaky` reads it and lists the tests that failed or needed a retry over the last runs, with their pass rate, and the slowest tests. A test that passes most days and fails sometimes shows up there even if no single run looked wrong.

The history stays on the machine that ran the tests (the folder is not committed). In CI, keep `reports/history` between runs (for example with a cache) so it grows there too.

Run Chromium and Edge together with `npm run test:cross-browser`; the report shows each test per browser.

## Structure

- `tests/` - specs, one folder per feature (`Sync-N | Verify ...` titles)
- `pages/` - page objects: locators and actions of one page, no assertions about test intent
- `fixtures/` - Playwright fixtures; they chain `test-fixtures` -> `navigation-fixtures` -> feature fixtures
- `test-data/` - JSON with labels, messages and roles; never people, projects or dates of the live system
- `utils/` - shared helpers (dates, text, waits)
- `config/` - `qa.env` (secret, ignored) and `qa.env.example`

## Rules the tests follow

- **No hardcoded live data.** People, projects, categories and counts are read from the application at run time, and every check compares the application with itself (a list with its footer, a dashboard with its source page). Dates are computed from today.
- **Every test cleans up after itself.** Tests that change data live in files named `*.data.spec.ts` (they run alone, one at a time, in the `-data` project of a browser), use names with a QA prefix and a timestamp, and remove what they created in `finally` or in a fixture teardown. Throwaway Employees (`QA Flow ...`) are created and deleted per test by `newEmployee` in `fixtures/flows-fixtures.ts`.
- **No fixed sleeps.** Tests wait for a condition: `expect.poll`, web-first assertions, or `waitForStableText` / `waitUntilStable` for lists the app draws in after it opens.
- **Shared environment.** The tests run against a shared dev server that other people use. The worker count is limited (see `playwright.config.ts`) and tests that change data run on one worker.

## Known limits of the application (the tests allow for them)

- Projects and EOD entries cannot be deleted. The project test leaves one Inactive `QAP...` project per run; Daily Log category tests leave one Inactive `QA Org Category ...` per run.
- The app takes "today" from UTC. Between local midnight and the morning it differs from the local date; tests that depend on it either check both or note the difference as an annotation.
- Lists keep what they fetched when the page was opened: tests reload before they read data another user changed.
- The approvals tests that decide an entry of the Admin account use up one day of it per run and skip when no day is left.
