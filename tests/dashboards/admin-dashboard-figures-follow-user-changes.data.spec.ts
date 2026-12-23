import { test, expect, admin } from '../../fixtures/flows-fixtures';
import { AdminDashboardPage } from '../../pages/Admindashboardpage';

// The figures of the Admin dashboard are checked against changes that are made here, so no number is assumed: each one is compared with its own value from before
test('Sync-4 | Verify admin dashboard figures follow the creation, deactivation and deletion of a user', { tag: '@regression' }, async ({ page, sidebar, signInAs, newEmployee, userManagement }) => {

    test.setTimeout(300000);

    const dashboard = new AdminDashboardPage(page);

    // The figures as the server has them now: the page is loaded afresh each time
    const figures = async () => {

        await page.goto('/admin/dashboard');
        await dashboard.waitForLoaded();

        const eod = await dashboard.getEodToday();

        return {
            total: await dashboard.kpiValue('Total Users'),
            active: await dashboard.kpiValue('Active Users'),
            inactive: await dashboard.kpiValue('Inactive Users'),
            newJoiners: await dashboard.statValue('New Joiners (7 days)'),
            expected: eod.expected
        };

    };

    await signInAs(admin);

    const before = await figures();

    // Creates a new active Employee, who joined today
    const employee = await newEmployee();

    await test.step('A new user raises total, active, expected EODs and new joiners by one', async () => {

        await expect.poll(figures, { timeout: 60000, message: 'Figures after the user was created' }).toEqual({
            total: before.total + 1,
            active: before.active + 1,
            inactive: before.inactive,
            newJoiners: before.newJoiners + 1,
            expected: before.expected + 1
        });

    });

    await test.step('Deactivating the user moves it from active to inactive and takes it out of the expected EODs', async () => {

        await sidebar.clickLink('/admin/users');
        await userManagement.waitForLoaded();
        await userManagement.findUser(employee.name);
        await userManagement.deactivate(employee.name);

        await expect.poll(figures, { timeout: 60000, message: 'Figures after the user was deactivated' }).toEqual({
            total: before.total + 1,
            active: before.active,
            inactive: before.inactive + 1,
            newJoiners: before.newJoiners + 1,
            expected: before.expected
        });

    });

    await test.step('Deleting the user brings every figure back to what it was', async () => {

        await sidebar.clickLink('/admin/users');
        await userManagement.waitForLoaded();
        await userManagement.findUser(employee.name);
        await userManagement.deleteUser(employee.name, employee.email);

        await expect.poll(figures, { timeout: 60000, message: 'Figures after the user was deleted' }).toEqual(before);

    });

});
