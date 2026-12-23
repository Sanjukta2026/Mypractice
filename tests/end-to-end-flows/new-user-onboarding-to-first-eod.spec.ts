import { test, expect, reviewer, flowsData, navigationData } from '../../fixtures/flows-fixtures';
import { isoDate } from '../../utils/Dateutil';

const employeeRole = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-20 | Verify New User Onboarding to First EOD', { tag: '@mutating' }, async ({ page, sidebar, signInAs, signInWith, newEmployee, workday, changePassword, userManagement, dailyLog, approvals, eodHistory, dashboard }) => {

    test.setTimeout(420000);

    const employee = await newEmployee();
    const description = `QA onboarding ${employee.employeeId}`;

    await test.step('The Admin sees the new account in User Management as an active Employee of the chosen manager', async () => {

        // newEmployee leaves the Admin on the user list
        await userManagement.findUser(employee.name);

        const row = userManagement.row(employee.name);

        await expect(row).toBeVisible();
        await expect(row).toContainText(employee.email);
        await expect(row).toContainText(employee.employeeId);
        await expect(row).toContainText(employeeRole.role);
        await expect(row).toContainText(reviewer.displayName);
        await expect(row).toContainText('Active');

        expect(employee.temporaryPassword.length, 'a temporary password was issued').toBeGreaterThan(0);

    });

    await test.step('A wrong password does not sign in', async () => {

        await signInWith(employee.email, flowsData.login.wrongPassword);

        await expect(page.getByText(flowsData.login.invalid)).toBeVisible();
        await expect(page).toHaveURL(/\/login$/);

    });

    await test.step('The temporary password only leads to the page that asks for a new password', async () => {

        await signInWith(employee.email, employee.temporaryPassword);

        await changePassword.waitForLoaded();

        // The rest of the app stays closed until the password is changed
        await page.goto('/dashboard');
        await expect(page).toHaveURL(new RegExp(`${flowsData.changePassword.path}$`));

    });

    await test.step('The new password has to be strong and typed twice the same', async () => {

        await changePassword.fill(flowsData.changePassword.weak);
        await changePassword.submit.click();

        await expect(page.getByText(flowsData.changePassword.weakMessage)).toBeVisible();

        await changePassword.fill(employee.password, `${employee.password}x`);
        await changePassword.submit.click();

        await expect(page.getByText(flowsData.changePassword.mismatchMessage)).toBeVisible();

        await expect(page).toHaveURL(new RegExp(`${flowsData.changePassword.path}$`));

    });

    await test.step('A valid password opens the app with the home page of an Employee', async () => {

        await changePassword.set(employee.password);

        await expect(page).toHaveURL(new RegExp(`${employeeRole.homePath}$`));

        await dashboard.waitForLoaded();
        await expect(dashboard.greeting).toContainText(employee.name);

    });

    await test.step('The menu is the one of an Employee and the pages of other roles are closed', async () => {

        const paths = await sidebar.getLinkPaths();

        for (const item of employeeRole.menu) expect(paths, `menu link ${item.label}`).toContain(item.path);

        expect(paths.filter(path => path.startsWith('/admin') || path.includes('approvals')), 'links of other roles').toEqual([]);

        for (const closed of ['/admin/users', '/my-reports/approvals']) {

            await page.goto(closed);

            await expect(page, `${closed} is closed for a new Employee`).toHaveURL(new RegExp(`${employeeRole.homePath}$`));

        }

    });

    await test.step('Nothing is logged yet, and the password of the first sign in does not work any more', async () => {

        await sidebar.clickLink('/eod/history');

        await expect(eodHistory.heading).toHaveText('My EOD History');
        await expect(page.getByText('0 entries')).toBeVisible();

        await signInWith(employee.email, employee.temporaryPassword);

        await expect(page.getByText(flowsData.login.invalid)).toBeVisible();

        await signInWith(employee.email, employee.password);

        await expect(page).toHaveURL(new RegExp(`${employeeRole.homePath}$`));

    });

    await test.step('The first EOD is submitted and waits for the manager the Admin chose', async () => {

        // A past working day, so that nothing of the test shows in the figures of today
        const day = await workday();

        const [category] = await dailyLog.categoryOptions(day);

        await dailyLog.submitEntry(day, [{ category, hours: flowsData.bench.hours, description, status: flowsData.bench.status }], flowsData.bench.nextDayPlan);

        await sidebar.clickLink('/eod/history');
        await expect.poll(async () => eodHistory.freshStatusOf(day), { timeout: 60000 }).toBe(`${reviewer.displayName}: Pending`);

        await signInAs(reviewer);
        await sidebar.clickLink('/my-reports/approvals');
        await approvals.waitForLoaded();
        await approvals.search(employee.name);

        const card = (await approvals.getCards()).find(item => item.text.includes(description));

        expect(card, 'Card of the first EOD of the new employee').toBeDefined();
        expect(card!.employee).toBe(employee.name);
        expect(card!.employeeId).toContain(employee.employeeId);
        expect(card!.date).toBe(day);

    });

});
