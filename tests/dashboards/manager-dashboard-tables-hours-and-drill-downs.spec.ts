import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';
import { normalizeText, escapeRegExp } from '../../utils/Textutil';

const projectManager = navigationData.roles.find(role => role.role === 'Project Manager')!;
const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-4 | Verify project manager dashboard tables, utilization hours and drill-down links', { tag: '@regression' }, async ({ page, sidebar, managerDashboard, projectsList, signInAs }) => {

    test.setTimeout(240000);

    await signInAs(projectManager);
    await managerDashboard.waitForLoaded();

    const projectFilter = managerDashboard.filter('Filter by project');

    // The project list is filled in once the data has arrived
    await expect.poll(() => projectFilter.locator('option').count()).toBeGreaterThan(1);

    const projectNames = (await projectFilter.locator('option').allInnerTexts())
        .map(normalizeText)
        .filter(name => name !== 'All projects');

    await test.step('Tables sort, search and page through their rows', async () => {

        const column = (table: typeof managerDashboard.projectTable, index: number) =>
            table.locator(`tbody tr td:nth-child(${index})`).allInnerTexts();

        const isSorted = (values: number[], direction: number) =>
            values.every((value, index) => index === 0 || (value - values[index - 1]) * direction >= 0);

        const numbers = async (table: typeof managerDashboard.projectTable, index: number) =>
            (await column(table, index)).map(text => parseFloat(text));

        // Start from a clean dashboard: no page, filter or search left over from the steps above
        await page.reload();
        await managerDashboard.waitForLoaded();

        const planned = managerDashboard.projectTable.getByRole('button', { name: 'PLANNED' });

        // Sorting the project table by planned hours puts the rows in order, and a second click reverses it
        await planned.click();

        await expect.poll(async () => {
            const values = await numbers(managerDashboard.projectTable, 2);
            return values.length > 1 && (isSorted(values, 1) || isSorted(values, -1));
        }).toBe(true);

        const firstDirection = isSorted(await numbers(managerDashboard.projectTable, 2), 1) ? 1 : -1;

        await planned.click();

        await expect.poll(async () => isSorted(await numbers(managerDashboard.projectTable, 2), -firstDirection)).toBe(true);

        // The resource table pages through all of its employees
        const total = await managerDashboard.totalFrom(managerDashboard.resourcePagination);

        const seen: string[] = [];
        const nextResources = page.getByRole('button', { name: 'Next page' }).nth(1);

        for (let guard = 0; guard < 30; guard++) {

            seen.push(...await managerDashboard.resourceTable.locator('tbody tr').allInnerTexts());

            if (!await nextResources.isEnabled()) break;

            await nextResources.click();

        }

        expect(seen).toHaveLength(total);

        // Searching an employee keeps only that employee in the resource table and in the missing EOD table
        const employee = normalizeText(seen[0].split('\t')[0]);

        await managerDashboard.resourceSearch.fill(employee);

        await expect.poll(async () => {

            const names = (await managerDashboard.resourceTable.locator('tbody tr td:first-child').allInnerTexts()).map(normalizeText);

            return names.length > 0 && names.every(name => name.toLowerCase().includes(employee.toLowerCase()));

        }).toBe(true);

        await managerDashboard.resourceSearch.fill('');

        await managerDashboard.missingEodSearch.fill('zzz-no-such-employee');

        await expect(managerDashboard.missingEodTable).toContainText(/No .*match/i);

        await managerDashboard.missingEodSearch.fill('');

    });

    await test.step('Missing EOD table lists the employees counted by the Missing EOD card', async () => {

        const missing = await managerDashboard.kpiNumber('Missing EOD');

        expect(await managerDashboard.totalFrom(managerDashboard.missingEodPagination)).toBe(missing);

        // Every row names an employee, a project and how many days are missing
        const rows = await managerDashboard.missingEodTable.locator('tbody tr').evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

        for (const cells of rows) {
            expect(cells[0].length).toBeGreaterThan(0);
            expect(Number(cells[4])).toBeGreaterThan(0);
        }

    });

    await test.step('Planned and actual hours and utilization match the Projects Utilization report', async () => {

        const dashboard: { name: string; actual: number; utilization: number }[] = [];
        const nextProjects = page.getByRole('button', { name: 'Next page' }).first();

        for (let guard = 0; guard < 10; guard++) {

            for (const cells of await managerDashboard.projectTable.locator('tbody tr').evaluateAll(trs =>
                trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim())))) {

                dashboard.push({ name: normalizeText(cells[0]), actual: parseFloat(cells[2]), utilization: parseFloat(cells[4]) });

            }

            if (!await nextProjects.isEnabled()) break;

            await nextProjects.click();

        }

        const overall = await managerDashboard.kpiNumber('Overall Utilization');

        await managerDashboard.kpiCard('Overall Utilization').click();

        await expect(page).toHaveURL(/\/projects\/utilization$/);
        await expect(page.getByText('Projects Utilization', { exact: true }).first()).toBeVisible();

        // The report fills in after the page opens: wait for its figures
        await expect.poll(async () => normalizeText(await page.locator('main').innerText())).toMatch(/\d+% Overall Utilization.*Total Approved Hours/);

        let report = normalizeText(await page.locator('main').innerText());

        // The project overview of the report is paged: every page is read (the first pager on the page is the one of the projects)
        const projectsPager = page.getByRole('button', { name: 'Next page' }).first();
        const shownFrom = async () => Number((await page.getByText(/^Showing \d+ to \d+ of \d+ projects$/).innerText()).match(/Showing (\d+)/)![1]);

        for (let guard = 0; guard < 20 && await projectsPager.count() > 0 && await projectsPager.isEnabled(); guard++) {

            const before = await shownFrom();

            await projectsPager.click();

            await expect.poll(shownFrom).toBeGreaterThan(before);

            report += ' ' + normalizeText(await page.locator('main').innerText());

        }

        expect(Number(report.match(/(\d+)% Overall Utilization/)![1])).toBe(Math.round(overall));

        for (const project of dashboard) {

            const row = report.match(new RegExp(`${escapeRegExp(project.name)} (\\d+)% ([\\d.]+)h`));

            // The report lists the projects that have hours: a project without any is not in it
            if (!row && project.actual === 0) {

                test.info().annotations.push({ type: 'no hours', description: `${project.name} has no hours, so it is not in the Projects Utilization report` });

                continue;

            }

            expect(row, `${project.name} is in the report`).not.toBeNull();
            expect(Number(row![2]), `${project.name} actual hours`).toBe(project.actual);
            expect(Number(row![1]), `${project.name} utilization`).toBe(Math.round(project.utilization));

        }

    });

    await test.step('Missing EOD card opens the reports page with the same employees', async () => {

        await sidebar.clickLink(projectManager.homePath);
        await managerDashboard.waitForLoaded();

        const missing = await managerDashboard.kpiNumber('Missing EOD');

        await managerDashboard.kpiCard('Missing EOD').click();

        await expect(page).toHaveURL(/\/projects\/reports(\?.*)?$/);

        // "8 employees · 50 missing days in range": the number of employees equals the card
        await expect(managerDashboard.main)
            .toContainText(new RegExp(`(?<!\\d)${missing} employees?\\s*·\\s*\\d+ missing days? in range`), { timeout: 60000 });

    });

    await test.step('Project Settings link opens the settings of that project', async () => {

        await sidebar.clickLink(projectManager.homePath);
        await managerDashboard.waitForLoaded();

        const link = managerDashboard.projectTable.getByRole('link', { name: /^Settings for / }).first();

        await expect(link).toBeVisible();

        const href = await link.getAttribute('href');

        await link.click();

        await expect(page).toHaveURL(new RegExp(`${href}$`));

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

