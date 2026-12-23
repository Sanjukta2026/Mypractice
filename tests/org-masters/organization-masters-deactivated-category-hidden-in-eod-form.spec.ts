import { test, expect, admin, employee, orgData } from '../../fixtures/org-masters-fixtures';

const categories = orgData.categories;

test('Sync-16 | Verify Deactivated Category Is Hidden in EOD Form', { tag: '@mutating' }, async ({ page, signInAs, sidebar, orgMasters, eodReport, eodHistory }) => {

    test.setTimeout(240000);

    const name = `${orgData.qaPrefix} Category ${Date.now()}`;

    let day: string | null = null;

    // What the Employee is offered in the category list of a task
    const offered = async () => eodReport.categoryOptions(day!);

    // What the Admin has as active categories of the Employee scope
    const activeEmployeeCategories = async () => {

        await signInAs(admin);

        await sidebar.clickLink(orgData.path);

        await orgMasters.waitForLoaded();

        await orgMasters.openCategories();

        await orgMasters.filterScope('Employee');

        return (await orgMasters.allCategories()).filter(category => category.status === 'Active').map(category => category.name);

    };

    await signInAs(employee);

    await sidebar.clickLink('/eod/history');

    day = await eodReport.latestOpenDay(eodHistory);

    test.skip(!day, 'The employee has no day without an entry, so there is no End-of-Day Report to open');

    try {

        await test.step('The form offers the active categories of the Employee scope and no other', async () => {

            const active = await activeEmployeeCategories();

            await signInAs(employee);

            expect((await offered()).sort()).toEqual(active.sort());

        });

        await test.step('An active category that the Admin adds is offered in the form', async () => {

            await activeEmployeeCategories();

            await orgMasters.addCategory({ name, scope: 'Employee', productive: true });

            await signInAs(employee);

            expect(await offered()).toContain(name);

        });

        await test.step('Once the Admin deactivates it, the form does not offer it any more', async () => {

            await activeEmployeeCategories();

            await orgMasters.deactivateCategory(name);

            expect((await orgMasters.allCategories()).find(category => category.name === name)?.status).toBe('Inactive');

            const active = await activeEmployeeCategories();

            await signInAs(employee);

            const options = await offered();

            expect(options).not.toContain(name);

            expect(options.sort()).toEqual(active.sort());

        });

    } finally {

        // Whoever the test ended as, the category is taken out of the forms by the Admin
        await signInAs(admin);

        await orgMasters.retireCategories([name]);

    }

});
