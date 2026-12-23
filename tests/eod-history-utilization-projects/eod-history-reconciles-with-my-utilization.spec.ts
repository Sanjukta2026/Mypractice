import { test, expect, navigationData } from '../../fixtures/eod-history-fixtures';
import { addDays, dateInputFormat, dayLabel } from '../../utils/Dateutil';
import { sumOf } from '../../utils/Textutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-6 | Verify my utilization days and hours reconcile with the approved entries in my EOD history', { tag: ['@sanity', '@regression'] }, async ({ sidebar, eodHistory, myUtilization, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    const today = new Date();
    const start = addDays(today, -28);

    await sidebar.clickLink('/utilization');
    await myUtilization.waitForLoaded();
    await myUtilization.selectRange('4 W', start, today);

    const summary = await myUtilization.getSummary();
    const dailyRows = await myUtilization.getDailyRows();

    await sidebar.clickLink('/eod/history');
    await eodHistory.waitForLoaded();

    await eodHistory.filterByStatus('Approved');
    await eodHistory.filterByDates(dateInputFormat(start), dateInputFormat(today));

    await expect.poll(async () => (await eodHistory.rowDates()).length).toBeGreaterThan(0);

    // Days without hours, such as holidays, are approved too but do not count in utilization
    const entries = (await eodHistory.collectEntries()).filter(entry => entry.hours > 0);

    await test.step('Every day with approved hours in My Utilization is an approved entry in My EOD History', async () => {

        expect(entries.map(entry => dayLabel(entry.date)).sort()).toEqual(dailyRows.map(row => row.day).sort());

        expect(summary.loggedDays).toBe(entries.length);

    });

    await test.step('The approved hours of each day and of the period are the same on both pages', async () => {

        for (const row of dailyRows) {

            const entry = entries.find(item => dayLabel(item.date) === row.day)!;

            expect(entry.hours, `Approved hours on ${row.day}`).toBeCloseTo(row.approvedHours, 1);

        }

        expect(sumOf(entries.map(entry => entry.hours))).toBeCloseTo(summary.approvedHours, 1);

    });

});
