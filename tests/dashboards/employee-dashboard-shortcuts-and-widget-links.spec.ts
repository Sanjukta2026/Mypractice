import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { dateInputFormat, firstDayOfMonth, mondayOfWeek, monthYear, firstDayOfPreviousMonth } from '../../utils/Dateutil';
import { normalizeText } from '../../utils/Textutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-4 | Verify employee dashboard shortcuts and widgets open the right pages with the right data', async ({ page, sidebar, employeeDashboard, myProjects, signInAs }) => {

    test.setTimeout(240000);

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

    await signInAs(employee);
    await waitForDashboard();

    const utilization = await employeeDashboard.getUtilization();
    const dashboardText = normalizeText(await employeeDashboard.main.innerText());

    await test.step('Submit on a missed day opens the Daily Log for exactly that day', async () => {

        const missedDates = await employeeDashboard.getMissedSubmissionDates();

        // Check the first two missed days
        for (const date of missedDates.slice(0, 2)) {

            const [year, month, day] = date.split('-');

            await page.locator(`a[href="/eod/submit?date=${date}"]`).click();

            await expect(page).toHaveURL(new RegExp(`/eod/submit\\?date=${date}$`));

            await expect(page.locator('main h1').first()).toHaveText(/End-of-Day Report/);
            await expect(page.locator('main')).toContainText(`${day}-${month}-${year}`);

            await sidebar.clickLink(employee.homePath);
            await waitForDashboard();

        }

    });

    await test.step("Submit Now opens today's Daily Log when today still needs an EOD", async () => {

        if (await employeeDashboard.submitNow.isVisible()) {

            await employeeDashboard.submitNow.click();

            await expect(page).toHaveURL(/\/eod\/submit/);
            await expect(page.locator('main')).toContainText(asInApp(today));

            await sidebar.clickLink(employee.homePath);
            await waitForDashboard();

        } else {

            // On a weekend or holiday, or once the EOD is in, the card explains why there is no button
            await expect(employeeDashboard.main).toContainText(/Weekend|Holiday|not required|Submitted/i);

        }

    });

    await test.step('Projects on the dashboard are the projects listed in My Projects', async () => {

        const dashboardText = normalizeText(await employeeDashboard.main.innerText());

        await sidebar.clickLink('/my-projects');
        await myProjects.waitForLoaded();

        const projectCount = await myProjects.assignedCount();

        expect(await myProjects.rows.count()).toBe(projectCount);

        for (const row of await myProjects.rows.all()) {

            const name = normalizeText((await row.locator('td').first().innerText()).split('\n')[0]);

            expect(dashboardText, `${name} is on the dashboard`).toContain(name);

        }

        await sidebar.clickLink(employee.homePath);
        await waitForDashboard();

    });

    await test.step('Month buttons show the days of the other month', async () => {

        await expect(employeeDashboard.monthLabel).toHaveText(monthYear(today));
        await expect(employeeDashboard.nextMonthButton).toBeDisabled();

        await employeeDashboard.previousMonthButton.click();

        const previous = firstDayOfPreviousMonth(today);

        await expect(employeeDashboard.monthLabel).toHaveText(monthYear(previous));

        // The calendar draws every day of that month
        const daysInPreviousMonth = new Date(previous.getFullYear(), previous.getMonth() + 1, 0).getDate();

        await expect.poll(async () => (await employeeDashboard.getCalendarDays()).length).toBe(daysInPreviousMonth);

        await employeeDashboard.nextMonthButton.click();

        await expect(employeeDashboard.monthLabel).toHaveText(monthYear(today));

    });

    await test.step('Full report and View all open the utilization report and the EOD history', async () => {

        await sidebar.clickLink(employee.homePath);
        await waitForDashboard();

        // Weekly and monthly utilization link to the utilization report
        await employeeDashboard.main.getByRole('button', { name: 'Full report' }).nth(1).click();

        await expect(page).toHaveURL(/\/utilization$/);

        // The report lists every approved day: the days of this month add up to the monthly approved hours
        await page.getByRole('button', { name: '3 M', exact: true }).click();

        await expect(page.locator('main')).toContainText(/DAILY HISTORY/i);

        await expect.poll(async () => {

            const report = normalizeText(await page.locator('main').innerText());

            const rows = [...report.matchAll(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2}) ([A-Z][a-z]{2}) ([\d.]+)h ([\d.]+)h/g)]
                .filter(row => row[2] === SHORT_MONTHS[today.getMonth()]);

            return rows.reduce((sum, row) => sum + Number(row[4]), 0);

        }).toBe(utilization.month.approved);

        await sidebar.clickLink(employee.homePath);
        await waitForDashboard();

        await employeeDashboard.main.getByRole('link', { name: 'View all' }).or(employeeDashboard.main.getByRole('button', { name: 'View all' })).first().click();

        await expect(page).toHaveURL(/\/eod\/history$/);

    });

    await test.step('EOD inbox, blockers and last issue agree with their own pages', async () => {

        await sidebar.clickLink('/blockers');

        await expect(page.getByRole('heading', { name: 'My Blockers' })).toBeVisible();

        await expect(page.locator('main')).toContainText(/\d+\s*Total Blockers/i, { timeout: 60000 });

        const blockers = normalizeText(await page.locator('main').innerText()).match(/(\d+) Total Blockers.*?(\d+) Needs Response.*?(\d+) Reviewer Replied/i)!;

        const totalBlockers = Number(blockers[1]);
        const activeBlockers = Number(blockers[2]) + Number(blockers[3]);

        await sidebar.clickLink('/employee/eod-inbox');

        await expect(page.getByRole('heading', { name: 'EOD Inbox' })).toBeVisible();

        const inbox = await page.getByRole('button', { name: /^Needs Response \(\d+\)$/ }).or(page.getByRole('tab', { name: /^Needs Response \(\d+\)$/ })).first().innerText();

        const needsResponse = Number(inbox.match(/\((\d+)\)/)![1]);

        expect(dashboardText.includes('No active blockers')).toBe(activeBlockers === 0);
        expect(dashboardText.includes('No pending replies')).toBe(needsResponse === 0);

        // Without any blocker ever reported there can be no recent issue
        if (totalBlockers === 0) {
            expect(dashboardText).toContain('No issues');
        }

    });

});
