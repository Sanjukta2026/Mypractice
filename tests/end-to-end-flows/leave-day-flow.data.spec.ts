import { test, expect, reviewer, flowsData } from '../../fixtures/flows-fixtures';
import { isoDate } from '../../utils/Dateutil';

test('Sync-20 | Verify Leave Day Flow', { tag: '@regression' }, async ({ page, sidebar, signInAs, newEmployee, onboard, dailyLog, approvals, eodHistory, dashboard }) => {

    test.setTimeout(420000);

    const employee = await newEmployee();

    await onboard(employee);

    await dashboard.waitForLoaded();

    // The day of the leave is one the app itself shows as a working day of the past without an entry (weekends and holidays are marked as such)
    const now = new Date();
    const calendar = await dashboard.getCalendarDays();
    const open = calendar.filter(day => day.status === 'No entry' && day.day < now.getDate()).sort((first, second) => second.day - first.day);

    test.skip(open.length === 0, 'The new employee has no past working day this month to take leave for');

    const leaveDay = new Date(now.getFullYear(), now.getMonth(), open[0].day);
    const iso = isoDate(leaveDay);

    const overviewBefore = await dashboard.getMonthOverview();

    // The history and the dashboard keep what they fetched when they were opened: they are loaded again for every read
    const freshDashboard = async () => {

        await page.goto('/dashboard');
        await dashboard.waitForLoaded();

    };

    await test.step('The employee records the whole day as leave and it is approved without a reviewer', async () => {

        await dailyLog.recordLeave(iso, flowsData.bench.nextDayPlan);

        await expect(dailyLog.main.getByText('This log has been approved. No changes can be made.')).toBeVisible();
        await expect(dailyLog.main.getByText('Auto-approved')).toBeVisible();

        // An approved day is closed: nothing in the form can be sent or saved again
        await expect(dailyLog.submitButton).toHaveCount(0);
        await expect(dailyLog.main.getByRole('button', { name: 'Save draft' })).toHaveCount(0);

    });

    await test.step('My EOD History lists it as a leave day with no hours, approved automatically', async () => {

        await sidebar.clickLink('/eod/history');

        await expect.poll(async () => eodHistory.freshStatusOf(iso), { timeout: 60000 }).toMatch(/Auto-approved: Approved/);

        const entry = (await eodHistory.pageEntries()).find(day => isoDate(day.date) === iso)!;

        expect(entry.text).toContain('Leave day');
        expect(entry.hours).toBe(0);

    });

    await test.step('The dashboard moves the day from No entry to Approved', async () => {

        await freshDashboard();

        const day = (await dashboard.getCalendarDays()).find(item => item.day === leaveDay.getDate())!;

        expect(day.status).toBe('Approved');

        const overview = await dashboard.getMonthOverview();

        expect(overview.approved).toBe(overviewBefore.approved + 1);
        expect(overview.noEntry).toBe(overviewBefore.noEntry - 1);

        // The same working days as before: only the state of one of them changed
        expect(overview.working).toBe(overviewBefore.working);

        const recent = (await dashboard.getRecentEntries()).find(entry => entry.day === leaveDay.getDate());

        expect(recent, 'The leave day in Recent Entries').toBeDefined();
        expect(recent!.status).toBe('APPROVED');
        expect(recent!.hours).toBe(0);

    });

    await test.step('The reviewer has nothing to decide for it', async () => {

        await signInAs(reviewer);
        await sidebar.clickLink('/my-reports/approvals');
        await approvals.waitForLoaded();
        await approvals.search(employee.name);

        for (const tab of ['Pending', 'Approved', 'Rejected']) {

            await approvals.openTab(tab);

            expect((await approvals.getCards()).filter(card => card.employee === employee.name), `${tab} entries of the employee`).toEqual([]);

        }

    });

});
