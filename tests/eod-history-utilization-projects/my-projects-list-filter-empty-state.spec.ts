import { test, expect, navigationData, eodHistoryData } from '../../fixtures/eod-history-fixtures';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;
const projectData = eodHistoryData.projects;

// Nothing here depends on which projects the account has: the expected values are read from the page itself
test('Sync-6 | Verify my projects list, filter and empty state', { tag: '@regression' }, async ({ sidebar, myProjects, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    await sidebar.clickLink('/my-projects');
    await myProjects.waitForLoaded();

    const total = await myProjects.totalProjects();
    const projects = await myProjects.getProjectRows();
    const first = projects[0];

    await test.step('Assigned projects are listed with their columns', async () => {

        await expect(myProjects.heading).toHaveText('My Projects');

        for (const column of projectData.columns) {

            await expect(myProjects.table.getByRole('columnheader', { name: column })).toBeVisible();

        }

        // The count in the title matches the total of the list, and the rows are part of it
        expect(await myProjects.assignedCount()).toBe(total);
        expect(projects.length).toBeGreaterThan(0);
        expect(projects.length).toBeLessThanOrEqual(total);

        for (const project of projects) {

            expect(project.name).not.toBe('');
            expect(project.status).not.toBe('');

        }

    });

    await test.step('Search finds a project by name and by code', async () => {

        const terms = [first.name, first.code].filter(term => term !== '');

        for (const term of terms) {

            await myProjects.search(term);

            await expect(myProjects.rows.first()).toBeVisible();

            const found = await myProjects.getProjectRows();

            expect(found.map(project => project.name)).toContain(first.name);

            for (const project of found) {

                expect(`${project.name} ${project.code}`.toLowerCase()).toContain(term.toLowerCase());

            }

        }

        await myProjects.search('');

        await expect(myProjects.rows).toHaveCount(projects.length);

    });

    await test.step('Status filter shows only projects with that status', async () => {

        const statuses = await myProjects.statusOptions();

        expect(statuses).toContain(first.status);

        for (const status of statuses) {

            await myProjects.filterByStatus(status);

            const expected = projects.filter(project => project.status === status);

            if (expected.length === 0 && total === projects.length) {

                // Nothing on this account has that status
                await expect(myProjects.emptyMessage).toBeVisible();

                continue;

            }

            await expect(myProjects.rows.first()).toBeVisible();

            for (const project of await myProjects.getProjectRows()) {

                expect(project.status).toBe(status);

            }

        }

        // The status of the first project lists that project
        await myProjects.filterByStatus(first.status);

        await expect(myProjects.rows.first()).toBeVisible();

        expect((await myProjects.getProjectRows()).map(project => project.name)).toContain(first.name);

        // Back to all statuses
        await myProjects.statusFilter.selectOption({ index: 0 });

        await expect(myProjects.rows).toHaveCount(projects.length);

    });

    await test.step('No match shows an empty state', async () => {

        await myProjects.search(projectData.noMatchSearch);

        await expect(myProjects.emptyMessage).toBeVisible();
        await expect(myProjects.pagination).toHaveText('Showing 0 of 0 projects');

        await myProjects.search('');

        await expect(myProjects.rows).toHaveCount(projects.length);

    });

    await test.step('Selecting a project shows its details', async () => {

        await myProjects.projectButton(first.name).click();

        await expect(myProjects.main).toContainText('Project Name');
        await expect(myProjects.main).toContainText(new RegExp(`Client\\s*${first.client}\\s*Team Lead\\s*${first.teamLead}\\s*Status\\s*${first.status}`));

    });

});
