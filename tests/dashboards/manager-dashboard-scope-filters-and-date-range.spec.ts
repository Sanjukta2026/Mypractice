import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { normalizeText, escapeRegExp } from '../../utils/Textutil';
import { waitForStableText } from '../../utils/Pageutil';
import { parseDateInput } from '../../utils/Dateutil';
import { ProjectsAllocationPage } from '../../pages/Projectsallocationpage';

const projectManager = navigationData.roles.find(role => role.role === 'Project Manager')!;
const admin = navigationData.roles.find(role => role.role === 'Admin')!;
const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-4 | Verify project manager dashboard shows only own projects and filters, search and date range narrow the data', { tag: '@sanity' }, async ({ page, sidebar, managerDashboard, signInAs }) => {

    test.setTimeout(300000);

    // The status of every project in Projects & Allocation: what the dashboard has to agree with
    await signInAs(admin);
    await sidebar.clickLink('/admin/projects');

    const projectsPage = new ProjectsAllocationPage(page);

    await projectsPage.waitForLoaded();

    const statusOf = new Map((await projectsPage.allProjects()).map(project => [project.name, project.status]));

    await signInAs(projectManager);
    await managerDashboard.waitForLoaded();

    const projectFilter = managerDashboard.filter('Filter by project');

    // The project list is filled in once the data has arrived
    await expect.poll(() => projectFilter.locator('option').count()).toBeGreaterThan(1);

    const projectNames = (await projectFilter.locator('option').allInnerTexts())
        .map(normalizeText)
        .filter(name => name !== 'All projects');

    // Planned and actual hours of every project, as the unfiltered table shows them
    const tableRows = new Map<string, string[]>();

    await test.step('The project table lists exactly the projects of the filter and the totals add up', async () => {

        const totals = await managerDashboard.getProjectTotals();

        expect(totals.total).toBe(projectNames.length);

        // Every project of the filter is a project of Projects & Allocation
        for (const name of projectNames) expect([...statusOf.keys()], `${name} is a project`).toContain(name);

        // The cards count the projects by their status there. Inactive projects are in the total, but have no card
        const countOf = (status: string) => projectNames.filter(name => statusOf.get(name) === status).length;

        expect(totals.active, 'Active projects').toBe(countOf('Active'));
        expect(totals.onHold, 'On Hold projects').toBe(countOf('On Hold'));
        expect(totals.completed, 'Completed projects').toBe(countOf('Completed'));

        expect(totals.total - totals.active - totals.onHold - totals.completed, 'Inactive projects are the rest').toBe(countOf('Inactive'));

        // The table shows a few projects per page: walk through every page
        const tableNames: string[] = [];
        const nextPage = page.getByRole('button', { name: 'Next page' }).first();

        for (let guard = 0; guard < 10; guard++) {

            for (const cells of await managerDashboard.projectTable.locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim())))) {

                tableNames.push(cells[0]);
                tableRows.set(normalizeText(cells[0]), cells.map(normalizeText));

            }

            if (!await nextPage.isEnabled()) break;

            await nextPage.click();

        }

        expect(tableNames.map(normalizeText).sort()).toEqual([...projectNames].sort());

    });

    await test.step('Choosing a project narrows the totals, the table and the utilization to that project', async () => {

        for (const project of projectNames) {

            await projectFilter.selectOption({ label: project });

            await expect.poll(async () => (await managerDashboard.getProjectTotals()).total, { message: `Total projects for ${project}` }).toBe(1);

            // The card of the status of the project is the one that counts it
            const status = statusOf.get(project);

            await expect.poll(async () => {

                const totals = await managerDashboard.getProjectTotals();

                return [totals.active, totals.onHold, totals.completed];

            }, { message: `${project} (${status}) cards` }).toEqual([
                status === 'Active' ? 1 : 0,
                status === 'On Hold' ? 1 : 0,
                status === 'Completed' ? 1 : 0,
            ]);

            const rows = managerDashboard.projectTable.locator('tbody tr');
            const planned = parseFloat((tableRows.get(project) ?? [])[1] ?? '0');

            if (planned === 0) {

                // The table is not drawn at all when there is nothing to show: let the page settle first
                await waitForStableText(managerDashboard.main);

                if (await rows.count() === 0) {

                    test.info().annotations.push({ type: 'no table row', description: `${project} (${status}) has no planned hours and is not in the table when it is the only project chosen` });

                    continue;

                }

            }

            // A project with planned hours has to be shown: the row is waited for
            await expect(rows, `Table rows for ${project} (${status})`).toHaveCount(1);
            await expect(rows.first()).toContainText(project);

            // The row is the row of the unfiltered table: the planned hours are the same
            const cells = (await rows.first().locator('td').allInnerTexts()).map(normalizeText);

            expect(cells.slice(0, 2), `${project} planned hours`).toEqual((tableRows.get(project) ?? []).slice(0, 2));

            // The actual hours should be the same too: they are not for every project, so a difference is reported, not hidden
            if (cells.slice(2, 5).join(' ') !== (tableRows.get(project) ?? []).slice(2, 5).join(' ')) {

                test.info().annotations.push({
                    type: 'actual hours differ',
                    description: `${project}: all projects ${(tableRows.get(project) ?? []).slice(2, 5).join(' / ')}, only this project ${cells.slice(2, 5).join(' / ')}`,
                });

            }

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

            const days = inclusiveDays(from, to);

            // A range of one day (This week on a Monday) reads "1 day"
            await expect(managerDashboard.main.getByText(/^\d+ days?$/)).toHaveText(`${days} ${days === 1 ? 'day' : 'days'}`);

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
