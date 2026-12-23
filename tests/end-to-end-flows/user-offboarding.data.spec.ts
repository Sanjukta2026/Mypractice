import { test, expect, admin, flowsData, projectsData } from '../../fixtures/flows-fixtures';

test('Sync-20 | Verify User Offboarding', { tag: '@regression' }, async ({ page, sidebar, signInAs, signInWith, newEmployee, onboard, workday, userManagement, projectsPage, dailyLog }) => {

    test.setTimeout(420000);

    const employee = await newEmployee();

    // Whether the allocation dialog offers the employee. The page is loaded afresh: the dialog keeps the people it had when the page was opened
    const offeredForAllocation = async () => {

        await page.goto(projectsData.path);
        await projectsPage.waitForLoaded();
        await projectsPage.showAllocations();
        await projectsPage.openNewAllocation();

        // The employees are offered once a project is chosen
        await projectsPage.allocationProjectField.selectOption({ index: 1 });

        const offered = await projectsPage.suggestions(projectsPage.employeesField, employee.name);

        await projectsPage.closeDialog();

        return offered.some(person => person.startsWith(employee.name));

    };

    const openUsers = async () => {

        await sidebar.clickLink('/admin/users');
        await userManagement.waitForLoaded();
        await userManagement.findUser(employee.name);

    };

    await test.step('The employee works for a while: signs in and has a day waiting for review', async () => {

        await onboard(employee);

        // A past working day, so that nothing of the test shows in the figures of today
        const day = await workday();

        const [category] = await dailyLog.categoryOptions(day);

        await dailyLog.submitEntry(day, [{ category, hours: flowsData.bench.hours, description: `QA offboarding ${employee.employeeId}`, status: flowsData.bench.status }], flowsData.bench.nextDayPlan);

    });

    await test.step('While the account is active the employee can be allocated to projects', async () => {

        await signInAs(admin);

        expect(await offeredForAllocation()).toBe(true);

    });

    await test.step('Deactivating the account marks it Inactive and leaves only Activate and Delete', async () => {

        await openUsers();

        await userManagement.deactivate(employee.name);

        await expect(userManagement.row(employee.name)).toContainText('Inactive');

        await userManagement.actionsButton(employee.name).click();

        await expect(page.getByRole('menuitem', { name: 'Activate', exact: true })).toBeVisible();
        await expect(page.getByRole('menuitem', { name: 'Deactivate', exact: true })).toHaveCount(0);
        await expect(page.getByRole('menuitem', { name: 'Delete', exact: true })).toBeVisible();

        await page.keyboard.press('Escape');

    });

    await test.step('The deactivated employee can no longer sign in and is told why', async () => {

        await signInWith(employee.email, employee.password);

        await expect(page.getByText(flowsData.login.deactivated)).toBeVisible();
        await expect(page).toHaveURL(/\/login$/);

    });

    await test.step('The deactivated employee is not offered for new allocations', async () => {

        await signInAs(admin);

        expect(await offeredForAllocation()).toBe(false);

    });

    await test.step('Deleting the account removes it for good', async () => {

        await openUsers();

        await userManagement.deleteUser(employee.name, employee.email);

        await userManagement.findUser(employee.name);

        await expect(userManagement.actionsButton(employee.name)).toHaveCount(0);

        await signInWith(employee.email, employee.password);

        await expect(page.getByText(flowsData.login.invalid)).toBeVisible();

    });

});
