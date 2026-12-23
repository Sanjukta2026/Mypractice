import fs from 'node:fs';
import type { HistoryRun } from '../reporters/history-reporter.ts';

// npm run report:flaky [-- --runs 20]
// Reads the history the reporter keeps (reports/history/runs.jsonl) and lists the tests that were not stable over the last runs

const FILE = 'reports/history/runs.jsonl';

const argument = process.argv.indexOf('--runs');
const last = argument > -1 ? Number(process.argv[argument + 1]) : 20;

if (!fs.existsSync(FILE)) {
    console.log('No history yet: it is written by every test run. Run the tests and try again.');
    process.exit(0);
}

const runs: HistoryRun[] = fs.readFileSync(FILE, 'utf8')
    .split('\n')
    .filter(line => line.trim() !== '')
    .map(line => JSON.parse(line) as HistoryRun)
    .slice(-last);

type Stats = { runs: number; passed: number; failed: number; flaky: number; skipped: number; duration: number };

const stats = new Map<string, Stats>();

for (const run of runs) {

    for (const test of run.tests) {

        const key = `${test.id} [${test.project}]`;
        const entry = stats.get(key) ?? { runs: 0, passed: 0, failed: 0, flaky: 0, skipped: 0, duration: 0 };

        entry.runs++;
        entry[test.outcome]++;
        entry.duration += test.durationMs;

        stats.set(key, entry);

    }

}

const ran = (entry: Stats) => entry.runs - entry.skipped;
const rate = (entry: Stats) => (ran(entry) === 0 ? 100 : Math.round(((entry.passed) / ran(entry)) * 100));

const unstable = [...stats.entries()]
    .filter(([, entry]) => entry.failed > 0 || entry.flaky > 0)
    .sort((first, second) => rate(first[1]) - rate(second[1]) || second[1].failed - first[1].failed);

const always = [...stats.values()].filter(entry => entry.skipped === entry.runs).length;

console.log(`History of the last ${runs.length} run(s), ${stats.size} test(s) in all`);
console.log(`Stable: ${stats.size - unstable.length - always}   Unstable: ${unstable.length}   Always skipped: ${always}\n`);

if (unstable.length === 0) {

    console.log('No test failed or needed a retry in these runs.');

} else {

    console.log('Pass rate  Failed  Flaky  Runs  Test');

    for (const [name, entry] of unstable) {

        console.log(`${String(rate(entry)).padStart(8)}%  ${String(entry.failed).padStart(6)}  ${String(entry.flaky).padStart(5)}  ${String(ran(entry)).padStart(4)}  ${name}`);

    }

}

const slow = [...stats.entries()]
    .map(([name, entry]) => [name, Math.round(entry.duration / Math.max(ran(entry), 1) / 1000)] as const)
    .sort((first, second) => second[1] - first[1])
    .slice(0, 5);

console.log('\nSlowest tests (average seconds)');

for (const [name, seconds] of slow) console.log(`${String(seconds).padStart(8)}s  ${name}`);
