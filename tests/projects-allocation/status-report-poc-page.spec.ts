import { test, expect, admin, navigationData, projectsData } from '../../fixtures/projects-fixtures';

const poc = projectsData.poc;

test('Sync-14 | Verify Status Report POC page', { tag: '@sanity' }, async ({ page, sidebar, projectsPage, pocPage, signInAs }) => {

    test.setTimeout(240000);

    await signInAs(admin);

    // The projects the POC page has to be checked against
    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    const projects = await projectsPage.allProjects();

    await test.step('Status Report POC opens from the Admin menu', async () => {

        await sidebar.clickLink(projectsData.pocPath);

        await expect(page).toHaveURL(new RegExp(`${projectsData.pocPath}$`));

        await pocPage.waitForLoaded();

        await expect(page.getByText(poc.subtitle)).toBeVisible();
        await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Status Report POC');

        expect(await pocPage.columns()).toEqual(poc.columns);

    });

    await test.step('Every project listed is Active or On Hold and is a project of Projects & Allocation', async () => {

        const coverage = await pocPage.coverage();

        for (const row of coverage) {

            const project = projects.find(item => item.code === row.code);

            expect(project, `${row.code} is in the projects list`).toBeDefined();

            expect(row.project, `${row.code} name`).toBe(project!.name);
            expect(row.status, `${row.code} status`).toBe(project!.status);
            expect(['Active', 'On Hold'], `${row.code} status`).toContain(row.status);
            expect(row.manager, `${row.code} project manager`).toMatch(/\S/);
            expect(row.reason, `${row.code} reason`).toMatch(/\S/);

        }

        // A project is listed once
        expect(new Set(coverage.map(row => row.code)).size).toBe(coverage.length);

        // Projects that are not Active or On Hold are never listed
        const closed = projects.filter(project => project.status === 'Inactive' || project.status === 'Completed').map(project => project.code);

        expect(coverage.map(row => row.code).filter(code => closed.includes(code))).toEqual([]);

    });

    await test.step('The page has Remind PMs for the projects that are listed', async () => {

        await expect(pocPage.remindButton).toBeVisible();
        await expect(pocPage.remindButton).toBeEnabled();

    });

    await test.step('Super Admin sees the same coverage', async () => {

        const adminCoverage = await pocPage.coverage();

        await signInAs(navigationData.roles.find(role => role.role === 'Super Admin')!);

        await page.goto(projectsData.pocPath);

        await pocPage.waitForLoaded();

        expect(await pocPage.coverage()).toEqual(adminCoverage);

    });

    await test.step('An Employee does not get the page', async () => {

        await signInAs(navigationData.roles.find(role => role.role === 'Employee')!);

        expect(await sidebar.getLinkPaths()).not.toContain(projectsData.pocPath);

        await page.goto(projectsData.pocPath);

        await expect(page).not.toHaveURL(new RegExp(`${projectsData.pocPath}$`));

    });

});

test('Sync-14 | Verify Remind PMs reports the reminders', { tag: '@mutating' }, async ({ sidebar, pocPage, signInAs }) => {

    await signInAs(admin);

    await sidebar.clickLink(projectsData.pocPath);
    await pocPage.waitForLoaded();

    const listed = (await pocPage.coverage()).length;

    await pocPage.remindButton.click();

    // "Reminders sent: 0. Skipped: 1 (1 already reminded, 0 PM inactive)."
    const result = pocPage.page.getByText(new RegExp(poc.remindResult));

    await expect(result).toBeVisible();

    const text = await result.innerText();

    const sent = Number(text.match(/sent: (\d+)/)![1]);
    const skipped = Number(text.match(/Skipped: (\d+)/)![1]);

    // Every listed project is either reminded or skipped
    expect(sent + skipped).toBe(listed);

    // A second click does not remind the same PMs again
    await pocPage.remindButton.click();

    await expect(pocPage.page.getByText(/Reminders sent: 0\./)).toBeVisible();

});
