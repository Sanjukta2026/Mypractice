import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { monthYear, firstDayOfPreviousMonth } from '../../utils/Dateutil';
import { normalizeText } from '../../utils/Textutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-4 | Verify employee dashboard shortcuts open the right day, the right projects and the right month', async ({ page, sidebar, employeeDashboard, myProjects, signInAs }) => {

    test.setTimeout(120000);

    const today = new Date();
    const pad = (number: number) => String(number).padStart(2, '0');
    const asInApp = (date: Date) => `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;

    // The widgets of the dashboard are filled in one after another
    const waitForDashboard = async () => {

        await employeeDashboard.waitForLoaded();
        await expect(employeeDashboard.main).toContainText(/Weekends are shown on the monthly calendar/);
        await expect(employeeDashboard.main).toContainText(/Upcoming\s*\d+\s*days?/);

    };

    await signInAs(employee);
    await waitForDashboard();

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

});
