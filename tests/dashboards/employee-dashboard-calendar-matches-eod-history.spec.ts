import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { dateInputFormat, firstDayOfMonth } from '../../utils/Dateutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;
const admin = navigationData.roles.find(role => role.role === 'Admin')!;

test('Sync-4 | Verify employee dashboard calendar and month overview match the EOD history and holiday rules', { tag: '@sanity' }, async ({ sidebar, employeeDashboard, eodHistory, businessRules, signInAs }) => {

    test.setTimeout(180000);

    const today = new Date();
    const pad = (number: number) => String(number).padStart(2, '0');

    await signInAs(employee);
    await employeeDashboard.waitForLoaded();

    // The widgets are filled in one after another: wait for the last ones before reading anything
    await expect(employeeDashboard.main).toContainText(/Weekends are shown on the monthly calendar/);
    await expect(employeeDashboard.main).toContainText(/Upcoming\s*\d+\s*days?/);

    await expect.poll(async () => (await employeeDashboard.getCalendarDays()).length).toBeGreaterThanOrEqual(28);

    await expect.poll(async () => (await employeeDashboard.getHolidays().catch(() => [])).length).toBeGreaterThan(0);

    const days = await employeeDashboard.getCalendarDays();
    const overview = await employeeDashboard.getMonthOverview();
    const holidays = await employeeDashboard.getHolidays();

    const countOf = (status: string) => days.filter(day => day.status === status).length;

    await test.step('Month overview counts match the days drawn on the calendar', async () => {

        expect(overview.approved).toBe(countOf('Approved'));
        expect(overview.pending).toBe(countOf('Pending'));
        expect(overview.rejected).toBe(countOf('Rejected'));
        expect(overview.missed).toBe(countOf('Missed'));
        expect(overview.holiday).toBe(countOf('Holiday'));
        expect(overview.noEntry).toBe(countOf('No entry'));
        expect(overview.upcoming).toBe(countOf('Upcoming'));

        // Working days are all days except weekends and holidays
        expect(overview.working).toBe(days.filter(day => day.status !== 'Weekend' && day.status !== 'Holiday').length);

        // A day is complete once it is approved or waiting for review
        expect(overview.complete).toBe(overview.approved + overview.pending);

    });

    await test.step('Missed submissions list the same days as the calendar', async () => {

        const fromCalendar = days
            .filter(day => day.status === 'Missed')
            .map(day => `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(day.day)}`);

        expect((await employeeDashboard.getMissedSubmissionDates()).sort()).toEqual(fromCalendar.sort());

    });

    await test.step('Every approved, pending, rejected and missed day agrees with My EOD History', async () => {

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

        await eodHistory.filterByDates(dateInputFormat(firstDayOfMonth(today)), dateInputFormat(today));

        // Collect the history of this month, page by page
        const history = new Map<string, string>();

        // Wait until the list shows rows and they are all from this month
        await expect.poll(async () => {

            const dates = await eodHistory.rowDates();

            return dates.length > 0 && dates.every(date => date.getMonth() === today.getMonth());

        }).toBe(true);

        for (;;) {

            for (const text of await eodHistory.rowTexts()) {
                history.set(text.slice(0, 10), text);
            }

            // The page buttons are not shown when everything fits on one page
            if (!(await eodHistory.nextPage.isVisible()) || await eodHistory.nextPage.isDisabled()) {
                break;
            }

            const before = (await eodHistory.getPagination()).from;

            await eodHistory.nextPage.click();

            await expect.poll(async () => (await eodHistory.getPagination()).from).not.toBe(before);

        }

        // How each calendar status looks in the history list
        const expected: Record<string, RegExp> = {
            Approved: /Approved/,
            Pending: /Pending|Submitted/,
            Rejected: /Rejected/,
            // A day without a submitted EOD is "Missing" (nothing saved) or "Draft" (saved but not submitted)
            Missed: /Missing|Draft/,
        };

        for (const day of days) {

            if (!expected[day.status]) {
                continue;
            }

            const date = `${pad(day.day)}-${pad(today.getMonth() + 1)}-${today.getFullYear()}`;

            expect(history.get(date), `${date} is in My EOD History`).toBeDefined();
            expect(history.get(date), `${date} is ${day.status} on the calendar`).toMatch(expected[day.status]);

        }

    });

    await test.step('Holiday calendar matches the holidays set in Business Rules', async () => {

        // Every holiday of this month is drawn as a holiday on the calendar
        for (const holiday of holidays) {

            const [day, month] = holiday.date.split('-').map(Number);

            if (month === today.getMonth() + 1) {
                expect(days.find(item => item.day === day)?.status, `${holiday.date} on the calendar`).toBe('Holiday');
            }

        }

        await signInAs(admin);

        await sidebar.clickLink('/admin/rules');
        await businessRules.waitForLoaded();

        const ofThisYear = (await businessRules.getHolidays()).filter(holiday => holiday.date.endsWith(String(today.getFullYear())));

        expect(holidays).toEqual(ofThisYear);

    });

});
