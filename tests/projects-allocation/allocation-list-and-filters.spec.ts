import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';

const DATE = /^\d{2}-\d{2}-\d{4}$/;
// Rows that start on the same day come in no fixed order: lists are compared as sets
const sorted = <T extends { project: string; employeeId: string; from: string }>(rows: T[]) => [...rows].sort((first, second) => `${first.project}|${first.employeeId}|${first.from}`.localeCompare(`${second.project}|${second.employeeId}|${second.from}`));
const toTime = (text: string) => { const [day, month, year] = text.split('-').map(Number); return new Date(year, month - 1, day).getTime(); };

test('Sync-14 | Verify allocation list and filters', { tag: ['@sanity', '@regression'] }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(240000);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    const projects = await projectsPage.allProjects();

    await test.step('The Allocation tab shows the allocations with their columns', async () => {

        await projectsPage.showAllocations();

        await expect(projectsPage.newAllocationButton).toBeVisible();
        await expect(projectsPage.newProjectButton).toHaveCount(0);

        expect(await projectsPage.columns()).toEqual(projectsData.allocationColumns);

    });

    const allocations = await projectsPage.allAllocations();

    await test.step('The count, the footer and the rows agree', async () => {

        expect(allocations.length).toBeGreaterThan(0);

        expect(await projectsPage.allocationTotal()).toBe(allocations.length);
        expect((await projectsPage.shown()).of).toBe(allocations.length);

    });

    await test.step('Every row is complete', async () => {

        for (const row of allocations) {

            const label = `${row.employee} on ${row.project}`;

            expect(row.employee, label).toMatch(/\S/);
            expect(row.employeeId, label).toMatch(/^NF-/);
            expect(projectsData.percents, `${label} percent`).toContain(row.percent);
            expect(row.from, `${label} from`).toMatch(DATE);

            // The project is one of the projects: "CODE: name"
            expect(projects.map(project => `${project.code}: ${project.name}`), `${label} project`).toContain(row.project);

            // An allocation without an end date is open ended
            if (row.to !== '-') {
                expect(row.to, `${label} to`).toMatch(DATE);
                expect(toTime(row.to), `${label} ends after it starts`).toBeGreaterThanOrEqual(toTime(row.from));
            }

        }

        // The newest allocations are first
        const starts = allocations.map(row => toTime(row.from));

        expect(starts).toEqual([...starts].sort((first, second) => second - first));

    });

    await test.step('The list is paged and the pages follow each other', async () => {

        const pageSize = projectsData.allocationPageSize;

        if (allocations.length > pageSize) {

            expect(await projectsPage.allocations()).toHaveLength(pageSize);
            expect(await projectsPage.shown()).toEqual({ from: 1, to: pageSize, of: allocations.length });

            await expect(projectsPage.previousPage).toBeDisabled();

            const first = await projectsPage.allocations();

            await projectsPage.nextPage.click();

            await expect.poll(async () => (await projectsPage.shown()).from).toBe(pageSize + 1);

            expect(await projectsPage.allocations()).not.toEqual(first);

            await projectsPage.previousPage.click();

            await expect.poll(async () => (await projectsPage.shown()).from).toBe(1);

            expect(sorted(await projectsPage.allocations())).toEqual(sorted(first));

        } else {

            await expect(projectsPage.nextPage).toBeDisabled();

        }

    });

    await test.step('The project filter offers every project and shows only its allocations', async () => {

        const options = (await projectsPage.allocationProjectFilter.locator('option').allInnerTexts());

        expect(options[0]).toBe('All projects');
        expect(options.slice(1).sort()).toEqual(projects.map(project => `${project.code}: ${project.name}`).sort());

        for (const project of projects) {

            const label = `${project.code}: ${project.name}`;

            await projectsPage.filterAllocations({ project: label });

            const expected = allocations.filter(row => row.project === label);

            if (expected.length) {
                expect(sorted(await projectsPage.allAllocations()), label).toEqual(sorted(expected));
                expect(await projectsPage.allocationTotal(), label).toBe(expected.length);
            } else {
                expect(await projectsPage.emptyMessage(), label).toBe(projectsData.noAllocationsYetMessage);
            }

        }

        await projectsPage.clearAllocationFilters();

        expect(await projectsPage.allocationTotal()).toBe(allocations.length);

    });

    await test.step('Search finds an employee by a part of the name or by the employee id, whatever the case', async () => {

        const target = allocations[0];

        await projectsPage.filterAllocations({ search: target.employee.slice(1, 5).toUpperCase() });

        const byName = await projectsPage.allAllocations();

        expect(byName.map(row => row.employeeId)).toContain(target.employeeId);

        for (const row of byName) expect(row.employee.toLowerCase()).toContain(target.employee.slice(1, 5).toLowerCase());

        await projectsPage.filterAllocations({ search: target.employeeId.toLowerCase() });

        const byId = await projectsPage.allAllocations();

        expect(sorted(byId)).toEqual(sorted(allocations.filter(row => row.employeeId === target.employeeId)));

        await projectsPage.filterAllocations({ search: 'zzzzqqqq' });

        expect(await projectsPage.emptyMessage()).toBe(projectsData.noAllocationsMessage);

        await projectsPage.clearAllocationFilters();

    });

    await test.step('The project filter and the search work together', async () => {

        const target = allocations[0];

        await projectsPage.filterAllocations({ project: target.project, search: target.employee });

        const shown = await projectsPage.allAllocations();

        expect(sorted(shown)).toEqual(sorted(allocations.filter(row => row.project === target.project && row.employee.toLowerCase().includes(target.employee.toLowerCase()))));
        expect(shown.length).toBeGreaterThan(0);

        // An employee that is not on the project
        const other = projects.map(project => `${project.code}: ${project.name}`).find(label => !allocations.some(row => row.employeeId === target.employeeId && row.project === label))!;

        await projectsPage.filterAllocations({ project: other, search: target.employee });

        expect(await projectsPage.emptyMessage()).toBe(projectsData.noAllocationsMessage);

        await projectsPage.clearAllocationFilters();

    });

    await test.step('Every row can be edited or removed', async () => {

        const rows = await projectsPage.rows.count();

        await expect(projectsPage.rows.getByRole('button', { name: 'Edit' })).toHaveCount(rows);
        await expect(projectsPage.rows.getByRole('button', { name: 'Remove' })).toHaveCount(rows);

    });

    await test.step('Projects and Allocation tabs switch back and forth', async () => {

        await projectsPage.showProjects();

        expect(await projectsPage.columns()).toEqual(projectsData.projectColumns);

        await projectsPage.showAllocations();

        expect(await projectsPage.allocationTotal()).toBe(allocations.length);

    });

});
