import fs from 'fs';
import path from 'path';
import type { FullConfig, FullResult, Reporter, Suite } from '@playwright/test/reporter';

// One line per run is added to reports/history/runs.jsonl: the outcome of every test of the run.
// `npm run report:flaky` reads it to tell which tests are unstable over many runs, which a single run cannot show.
export const HISTORY_FILE = path.join('reports', 'history', 'runs.jsonl');

export type HistoryTest = {
    // Spec file and title, the same for every run
    id: string;
    project: string;
    // passed, failed, flaky (passed on a retry) or skipped
    outcome: 'passed' | 'failed' | 'flaky' | 'skipped';
    attempts: number;
    durationMs: number;
};

export type HistoryRun = {
    startedAt: string;
    status: string;
    durationMs: number;
    commit: string | null;
    tests: HistoryTest[];
};

export default class HistoryReporter implements Reporter {

    private suite!: Suite;
    private root = '';
    private startedAt = new Date();

    onBegin(config: FullConfig, suite: Suite) {

        this.suite = suite;
        this.root = config.rootDir;
        this.startedAt = new Date();

    }

    onEnd(result: FullResult) {

        const tests: HistoryTest[] = this.suite.allTests().map(test => {

            const outcome = test.outcome();

            return {
                id: `${path.relative(this.root, test.location.file).replace(/\\/g, '/')} > ${test.title}`,
                project: test.parent.project()?.name ?? '',
                outcome: outcome === 'expected' ? 'passed' : outcome === 'unexpected' ? 'failed' : outcome === 'flaky' ? 'flaky' : 'skipped',
                attempts: test.results.length,
                durationMs: test.results.reduce((sum, attempt) => sum + attempt.duration, 0),
            };

        });

        // A run that was stopped early (for example by a listing) has nothing to record
        if (tests.length === 0) return;

        const run: HistoryRun = {
            startedAt: this.startedAt.toISOString(),
            status: result.status,
            durationMs: result.duration,
            commit: process.env.GITHUB_SHA ?? null,
            tests,
        };

        try {

            fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
            fs.appendFileSync(HISTORY_FILE, `${JSON.stringify(run)}\n`);

        } catch (error) {

            // The history is a help: failing to write it must never fail a run
            console.warn(`The test history could not be written: ${String(error)}`);

        }

    }

}
