import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { normalizeText } from '../../utils/Textutil';

const projectManager = navigationData.roles.find(role => role.role === 'Project Manager')!;
const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-4 | Verify project manager dashboard shows only own projects and each project filter narrows the numbers', { tag: '@sanity' }, async ({ page, sidebar, managerDashboard, projectsList, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(projectManager);
    await managerDashboard.waitForLoaded();

    const projectFilter = managerDashboard.filter('Filter by project');

    // The project list is filled in once the data has arrived
    await expect.poll(() => projectFilter.locator('option').count()).toBeGreaterThan(1);

    const projectNames = (await projectFilter.locator('option').allInnerTexts())
        .map(normalizeText)
        .filter(name => name !== 'All projects');

    await test.step('The project table lists exactly the projects of the filter and the totals add up', async () => {

        const totals = await managerDashboard.getProjectTotals();

        expect(totals.total).toBe(projectNames.length);
        expect(totals.total).toBe(totals.active + totals.onHold + totals.completed);

        const tableNames = await managerDashboard.projectTable.locator('tbody tr td:first-child').allInnerTexts();

        expect(tableNames.map(normalizeText).sort()).toEqual([...projectNames].sort());

    });

    await test.step('Choosing a project narrows the totals, the table and the utilization to that project', async () => {

        for (const project of projectNames) {

            await projectFilter.selectOption({ label: project });

            await expect.poll(async () => (await managerDashboard.getProjectTotals()).total, { message: `Total projects for ${project}` }).toBe(1);

            const rows = managerDashboard.projectTable.locator('tbody tr');

            await expect(rows).toHaveCount(1);
            await expect(rows.first()).toContainText(project);

            // The utilization card equals the utilization of the only project left in the table
            const rowUtilization = parseFloat(await rows.first().locator('td').nth(4).innerText());

            await expect.poll(() => managerDashboard.kpiNumber('Overall Utilization'), { message: `Utilization for ${project}` })
                .toBeCloseTo(rowUtilization, 1);

            await projectFilter.selectOption({ label: 'All projects' });

            await expect.poll(async () => (await managerDashboard.getProjectTotals()).total).toBe(projectNames.length);

        }

    });

    await test.step('Missing EOD card equals the employees listed on the reports page', async () => {

        const missing = await managerDashboard.kpiNumber('Missing EOD');

        await managerDashboard.kpiCard('Missing EOD').click();

        await expect(page).toHaveURL(/\/projects\/reports(\?.*)?$/);

        // "8 employees · 50 missing days in range": the number of employees equals the card
        await expect(managerDashboard.main)
            .toContainText(new RegExp(`(?<!\\d)${missing} employees?\\s*·\\s*\\d+ missing days? in range`), { timeout: 60000 });

    });

    await test.step('Every project of the manager exists in the full project list', async () => {

        await signInAs(superAdmin);

        await sidebar.clickLink('/admin/reportee/pm/projects');
        await projectsList.waitForLoaded();

        const allProjects = (await projectsList.getProjects()).map(project => project.name);

        for (const project of projectNames) {
            expect(allProjects, `${project} is in the full project list`).toContain(project);
        }

        // The manager only sees a part of the portfolio
        expect(projectNames.length).toBeLessThanOrEqual(allProjects.length);

    });

});
