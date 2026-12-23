
import { test, expect, navigationData, eodHistoryData } from '../../fixtures/eod-history-fixtures';
import { addDays } from '../../utils/Dateutil';
import { sumOf } from '../../utils/Textutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-6 | Verify my utilization summary, calculation and range toggle', { tag: '@regression' }, async ({ sidebar, myUtilization, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    await sidebar.clickLink('/utilization');
    await myUtilization.waitForLoaded();

    await test.step('Summary and daily history are shown', async () => {

        await expect(myUtilization.heading).toHaveText('My Utilization');
        await expect(myUtilization.periodLabel).toBeVisible();

        for (const text of ['Average utilization', 'Productive hours', 'Bench hours', 'Weekly Trend', 'Daily History']) {

            await expect(myUtilization.main).toContainText(text, { ignoreCase: true });

        }

        // The legend explains the colours
        for (const text of ['Healthy', 'Under', 'Over', 'N/A']) {

            await expect(myUtilization.main).toContainText(text);

        }

        const summary = await myUtilization.getSummary();
        const rows = await myUtilization.getDailyRows();

        // One row for each logged day
        expect(rows.length).toBe(summary.loggedDays);
        expect(summary.loggedDays).toBeLessThanOrEqual(summary.workingDays);

    });

    await test.step('Utilization is calculated from the approved hours', async () => {

        const summary = await myUtilization.getSummary();
        const rows = await myUtilization.getDailyRows();

        // The hours of the days add up to the period totals
        expect(sumOf(rows.map(row => row.approvedHours))).toBeCloseTo(summary.approvedHours, 1);
        expect(sumOf(rows.map(row => row.availableHours))).toBeCloseTo(summary.availableHours, 1);

        // Average utilization = approved hours / available hours
        expect(summary.averagePercent).toBe(Math.round((summary.approvedHours / summary.availableHours) * 100));

        // Productive hours are the approved hours, bench hours are what is left of the available hours
        expect(summary.productiveHours).toBeCloseTo(summary.approvedHours, 1);
        // (more approved than available hours leaves nothing on the bench, it is never negative)
        expect(summary.benchHours).toBeCloseTo(Math.max(summary.availableHours - summary.approvedHours, 0), 1);

        // Each day follows the same rule
        for (const row of rows) {

            expect(row.percent).toBe(Math.round((row.approvedHours / row.availableHours) * 100));

        }

    });

    await test.step('Range toggle changes the period', async () => {

        const today = new Date();

        const startOf: Record<string, Date> = {
            '4 W': addDays(today, -28),
            '8 W': addDays(today, -56),
            '3 M': new Date(today.getFullYear(), today.getMonth() - 3, today.getDate()),
        };

        const workingDays: number[] = [];

        for (const range of eodHistoryData.utilization.ranges) {

            await myUtilization.selectRange(range, startOf[range], today);

            const summary = await myUtilization.getSummary();

            expect(summary.loggedDays).toBeLessThanOrEqual(summary.workingDays);

            workingDays.push(summary.workingDays);

        }

        // A longer range covers more working days: 4 weeks < 8 weeks < 3 months
        expect(workingDays[0]).toBeLessThan(workingDays[1]);
        expect(workingDays[1]).toBeLessThan(workingDays[2]);

        // Back to 4 weeks shows the same numbers as at the start
        await myUtilization.selectRange('4 W', startOf['4 W'], today);

        expect((await myUtilization.getSummary()).workingDays).toBe(workingDays[0]);

    });

});
