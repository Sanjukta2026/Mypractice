import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { dateInputFormat, firstDayOfMonth, mondayOfWeek, monthYear, firstDayOfPreviousMonth } from '../../utils/Dateutil';
import { normalizeText } from '../../utils/Textutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;
const admin = navigationData.roles.find(role => role.role === 'Admin')!;

test('Sync-4 | Verify employee dashboard EOD status, calendar and utilization reconcile with My EOD History and holiday rules', { tag: '@sanity' }, async ({ sidebar, employeeDashboard, eodHistory, businessRules, signInAs }) => {

    test.setTimeout(300000);

    const today = new Date();
    const pad = (number: number) => String(number).padStart(2, '0');
    const asInApp = (date: Date) => `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
    const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // The widgets of the dashboard are filled in one after another
    const waitForDashboard = async () => {

        await employeeDashboard.waitForLoaded();
        await expect(employeeDashboard.main).toContainText(/Weekends are shown on the monthly calendar/);
        await expect(employeeDashboard.main).toContainText(/Upcoming\s*\d+\s*days?/);
        await expect(employeeDashboard.main).toContainText(/RECENT ENTRIES/i);

    };

    // Hours of a history row, for example "08-12-2026 NForce Sync Testing 8.0 / 8.0h NForce Sync: Approved" -> 8
    const hoursOf = (row: string) => Number(row.match(/(\d+(?:\.\d+)?)(?: \/ \d+(?:\.\d+)?)?h(?: |$)/)![1]);

    await signInAs(employee);
    await waitForDashboard();

    await expect.poll(async () => (await employeeDashboard.getCalendarDays()).length).toBeGreaterThanOrEqual(28);

    await expect.poll(async () => (await employeeDashboard.getHolidays().catch(() => [])).length).toBeGreaterThan(0);

    const days = await employeeDashboard.getCalendarDays();
    const overview = await employeeDashboard.getMonthOverview();
    const holidays = await employeeDashboard.getHolidays();
    const summary = await employeeDashboard.getSummary();
    const utilization = await employeeDashboard.getUtilization();
    const trend = await employeeDashboard.getWeeklyTrend();
    const recent = await employeeDashboard.getRecentEntries();
    const dashboardText = normalizeText(await employeeDashboard.main.innerText());
    const missedDates = await employeeDashboard.getMissedSubmissionDates();

    const countOf = (status: string) => days.filter(day => day.status === status).length;

    // Filled in while My EOD History is open
    const history = new Map<string, string>();
    let latestRows: string[] = [];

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

    await test.step('Every day in Missed Submissions is a missed day on the calendar', async () => {

        const fromCalendar = days
            .filter(day => day.status === 'Missed')
            .map(day => `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(day.day)}`);

        // The list only offers recent days to submit, so it can be shorter than the calendar's missed days
        const listed = await employeeDashboard.getMissedSubmissionDates();

        for (const date of listed) {
            expect(fromCalendar, `${date} is a missed day on the calendar`).toContain(date);
        }

    });

    await test.step('Weekly trend shows the Monday of each week and ends with this week', async () => {

        expect(trend.length).toBeGreaterThan(0);

        for (const { week } of trend) {

            const [day, month] = week.split(' ');

            // The week label is a Monday, in this year or the one before
            const date = new Date(today.getFullYear(), SHORT_MONTHS.indexOf(month), Number(day));

            if (date.getTime() > today.getTime()) date.setFullYear(date.getFullYear() - 1);

            expect(date.getDay(), `${week} is a Monday`).toBe(1);

        }

        const monday = mondayOfWeek(today);

        expect(trend[trend.length - 1].week).toBe(`${monday.getDate()} ${SHORT_MONTHS[monday.getMonth()]}`);

        // The last week of the trend is the week shown in Weekly Utilization
        expect(trend[trend.length - 1].percent).toBe(utilization.week.percent);

    });

    await test.step('Utilization percentages are the approved hours out of the available hours', async () => {

        for (const period of [utilization.week, utilization.month]) {

            if (period.available === 0) {
                expect(period.percent).toBe('N/A');
            } else {
                expect(period.percent).toBe(`${Math.round((period.approved / period.available) * 100)}%`);
            }

        }

        // Month avg utilization at the top is the monthly utilization
        expect(summary.monthUtilization).toBe(utilization.month.percent);

    });

    await test.step('Every approved, pending, rejected and missed day agrees with My EOD History', async () => {

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

        // Read the latest rows before filtering: the dashboard's Recent Entries are the newest ones
        latestRows = await eodHistory.rowTexts();

        // The history has to reach back to the first day of the month and to the Monday of this week
        const from = new Date(Math.min(firstDayOfMonth(today).getTime(), mondayOfWeek(today).getTime()));

        await eodHistory.filterByDates(dateInputFormat(from), dateInputFormat(today));

        // Collect the history of this month, page by page

        // Wait until the list shows rows and they are all from this month
        await expect.poll(async () => {

            const dates = await eodHistory.rowDates();

            return dates.length > 0 && dates.every(date => date.getTime() >= from.getTime());

        }).toBe(true);

        // The list is drawn again after the dates are chosen, and it comes in pages: the rows of every page are collected again until they are as many
        // as the total the page shows
        await expect.poll(async () => {

            history.clear();

            // Back to the first page
            while (await eodHistory.previousPage.isVisible() && await eodHistory.previousPage.isEnabled()) {

                const before = (await eodHistory.getPagination()).from;

                await eodHistory.previousPage.click();

                await expect.poll(async () => (await eodHistory.getPagination()).from).toBeLessThan(before);

            }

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

            // The total is shown with the pages: a list that fits on one page has no pager
            const total = await eodHistory.pagination.isVisible() ? (await eodHistory.getPagination()).total : (await eodHistory.rowTexts()).length;

            return history.size === total;

        }, { message: 'The whole history of the range is collected', timeout: 60000 }).toBe(true);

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
            const row = history.get(date);

            expect(row, `${date} is in My EOD History`).toBeDefined();

            // A rejected EOD goes back to Draft so that the employee can correct and submit it again: the calendar shows the day as
            // Missed and offers it under Missed Submissions, while My EOD History keeps the reviewer's decision on the entry
            const returnedForCorrection = day.status === 'Missed' && /Rejected/.test(row!);

            if (returnedForCorrection) {

                const iso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(day.day)}`;

                expect(missedDates, `${date} was rejected, so it is offered again under Missed Submissions`).toContain(iso);

                // It is never counted as an approved or a pending day
                expect(row, `${date} is not approved or pending`).not.toMatch(/Approved|Pending|Submitted/);

            } else {

                expect(row, `${date} is ${day.status} on the calendar`).toMatch(expected[day.status]);

            }

        }

    });

    await test.step("Today's status, approved hours and Recent Entries agree with My EOD History", async () => {

        // Today's EOD status
        const todayRow = history.get(asInApp(today));

        if (/^Not Submitted$/i.test(summary.status)) {
            expect(todayRow ?? '', "Today has no submitted EOD in My EOD History").not.toMatch(/Submitted|Approved|Pending|Rejected/);
        } else {
            expect(todayRow, "Today is in My EOD History").toBeDefined();
        }

        // Approved hours of the week and of the month are the hours of the approved days in the history
        // The days of the history are dates without a time: the start of the range is the start of its day too
        const approvedHours = (from: Date) => [...history.entries()]
            .filter(([date, row]) => {
                const [day, month, year] = date.split('-').map(Number);
                return new Date(year, month - 1, day).getTime() >= new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime() && /Approved/.test(row);
            })
            .reduce((sum, [, row]) => sum + hoursOf(row), 0);

        expect(summary.weekApproved).toBe(approvedHours(mondayOfWeek(today)));
        expect(utilization.week.approved).toBe(summary.weekApproved);
        expect(utilization.month.approved).toBe(approvedHours(firstDayOfMonth(today)));

        // Recent Entries are the newest days that have an entry, drafts included: days without an EOD and holidays are left out
        // The newest days of the whole month collected above: the history page's own first page only covers its default date range
        const newestFirst = [...history.entries()]
            .sort(([first], [second]) => second.split('-').reverse().join('').localeCompare(first.split('-').reverse().join('')))
            .map(([, row]) => row);

        const entries = newestFirst.filter(row => !/Missing|Holiday/.test(row)).slice(0, recent.length);

        expect(recent.length).toBeGreaterThan(0);
        expect(entries).toHaveLength(recent.length);

        entries.forEach((row, index) => {

            const date = row.slice(0, 10).split('-').map(Number);

            expect(recent[index].day, `Recent entry ${index + 1} day`).toBe(date[0]);
            expect(recent[index].month, `Recent entry ${index + 1} month`).toBe(SHORT_MONTHS[date[1] - 1]);
            expect(recent[index].hours, `Recent entry ${index + 1} hours`).toBe(hoursOf(row));

            // A rejected day that is offered again under Missed Submissions is back to a draft on the dashboard
            const [rowDay, rowMonth, rowYear] = date;
            const returned = missedDates.includes(`${rowYear}-${pad(rowMonth)}-${pad(rowDay)}`);

            const expectedStatus = /Rejected/.test(row) ? (returned ? 'DRAFT' : 'REJECTED') : /Approved/.test(row) ? 'APPROVED' : /Draft/.test(row) ? 'DRAFT' : 'PENDING';

            expect(recent[index].status, `Recent entry ${index + 1} status`).toBe(expectedStatus);

        });

    });

    await test.step('Pending corrections follow the rejected days', async () => {

        expect(dashboardText.includes('Nothing needs correction')).toBe(overview.rejected === 0);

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

