import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { normalizeText, escapeRegExp } from '../../utils/Textutil';
import { parseDateInput } from '../../utils/Dateutil';

const projectManager = navigationData.roles.find(role => role.role === 'Project Manager')!;
const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-4 | Verify project manager dashboard shows only own projects and filters, search and date range narrow the data', { tag: '@sanity' }, async ({ page, managerDashboard, signInAs }) => {

    test.setTimeout(300000);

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

        // The table shows a few projects per page: walk through every page
        const tableNames: string[] = [];
        const nextPage = page.getByRole('button', { name: 'Next page' }).first();

        for (let guard = 0; guard < 10; guard++) {

            tableNames.push(...await managerDashboard.projectTable.locator('tbody tr td:first-child').allInnerTexts());

            if (!await nextPage.isEnabled()) break;

            await nextPage.click();

        }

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

    const optionsOf = async (name: string) => {

        const filter = managerDashboard.filter(name);

        await expect.poll(() => filter.locator('option').count()).toBeGreaterThan(1);

        return (await filter.locator('option').allInnerTexts()).map(normalizeText).slice(1);

    };

    const totalProjects = async () => (await managerDashboard.getProjectTotals()).total;

    const allProjects = projectNames.length;

    await test.step('Choosing a client narrows the projects to that client and resetting restores them', async () => {

        const clients = await optionsOf('Filter by client');

        await managerDashboard.filter('Filter by client').selectOption({ label: clients[0] });

        await expect.poll(totalProjects).toBeLessThanOrEqual(allProjects);
        await expect.poll(totalProjects).toBeGreaterThan(0);

        await managerDashboard.filter('Filter by client').selectOption({ index: 0 });

        await expect.poll(totalProjects).toBe(allProjects);

    });

    await test.step('Choosing an employee keeps the manager projects and narrows the employee tables', async () => {

        const employees = await optionsOf('Filter by employee');

        await managerDashboard.filter('Filter by employee').selectOption({ label: employees[0] });

        // Every row of the Resource Utilization table ends up belonging to the chosen employee
        await expect.poll(async () => {

            const names = (await managerDashboard.resourceTable.locator('tbody tr td:first-child').allInnerTexts()).map(normalizeText);

            return names.length > 0 && names.every(name => name === employees[0]);

        }).toBe(true);

        await managerDashboard.filter('Filter by employee').selectOption({ index: 0 });

    });

    await test.step('Choosing a team never shows more missing EODs than the whole portfolio', async () => {

        const missingAll = await managerDashboard.kpiNumber('Missing EOD');
        const teams = await optionsOf('Filter by team');

        await managerDashboard.filter('Filter by team').selectOption({ label: teams[0] });

        await expect.poll(() => managerDashboard.kpiNumber('Missing EOD')).toBeLessThanOrEqual(missingAll);

        await managerDashboard.filter('Filter by team').selectOption({ index: 0 });

        await expect.poll(() => managerDashboard.kpiNumber('Missing EOD')).toBe(missingAll);

    });

    await test.step('Searching a project lists only matching projects', async () => {

        const names = await managerDashboard.projectTable.locator('tbody tr td:first-child').allInnerTexts();
        const term = normalizeText(names[0]).split(' ')[0].toLowerCase();

        await managerDashboard.projectSearch.fill(term);

        await expect.poll(async () => {

            const rows = await managerDashboard.projectTable.locator('tbody tr td:first-child').allInnerTexts();

            return rows.length > 0 && rows.every(row => row.toLowerCase().includes(term));

        }).toBe(true);

        await managerDashboard.projectSearch.fill('zzz-no-such-project');

        await expect(managerDashboard.projectTable).toContainText('No project matches your search.');

        await managerDashboard.projectSearch.fill('');

        await expect.poll(() => managerDashboard.totalFrom(managerDashboard.projectPagination)).toBe(allProjects);

    });

    await test.step('Every date preset covers the days shown in its range', async () => {

        const inclusiveDays = (from: string, to: string) =>
            Math.round((parseDateInput(to).getTime() - parseDateInput(from).getTime()) / 86400000) + 1;

        for (const preset of ['This week', 'Last month', 'This month']) {

            await managerDashboard.selectPreset(preset);

            const from = await managerDashboard.fromDate.inputValue();
            const to = await managerDashboard.toDate.inputValue();

            await expect(managerDashboard.main.getByText(/^\d+ days?$/)).toHaveText(`${inclusiveDays(from, to)} days`);

        }

    });

    await test.step('A custom range counts the days from the chosen date to the last date', async () => {

        const today = new Date();
        const firstDay = Math.min(7, today.getDate());

        await managerDashboard.selectPreset('Custom');

        await managerDashboard.fromDate.click();

        // Days after today cannot be picked
        const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

        if (today.getDate() < lastDayOfMonth) {
            await expect(page.getByRole('button', { name: String(today.getDate() + 1), exact: true }).last()).toBeDisabled();
        }

        await page.getByRole('button', { name: String(firstDay), exact: true }).last().click();

        await expect(managerDashboard.main.getByText(/^\d+ days?$/)).toHaveText(`${today.getDate() - firstDay + 1} days`);

        await managerDashboard.selectPreset('This month');

    });

});
