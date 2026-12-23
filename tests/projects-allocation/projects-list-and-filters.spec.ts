import { test, expect, admin, navigationData, projectsData } from '../../fixtures/projects-fixtures';
import { escapeRegExp } from '../../utils/Textutil';

const TIMELINE = /^\d{1,2} [A-Z][a-z]{2} \d{4}[–-](Active|On Hold|Completed|Inactive|\d{1,2} [A-Z][a-z]{2} \d{4})$/;

test('Sync-14 | Verify projects list and filters', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, projectsPage, signInAs }) => {

    test.setTimeout(240000);

    await signInAs(admin);

    await test.step('Projects & Allocation opens from the Admin menu on the Projects tab', async () => {

        await sidebar.clickLink(projectsData.path);

        await expect(page).toHaveURL(new RegExp(`${projectsData.path}$`));

        await projectsPage.waitForLoaded();

        await expect(projectsPage.subtitle).toBeVisible();
        await expect(projectsPage.projectsTab).toBeVisible();
        await expect(projectsPage.allocationTab).toBeVisible();
        await expect(projectsPage.newProjectButton).toBeVisible();

        expect(await projectsPage.columns()).toEqual(projectsData.projectColumns);

    });

    const projects = await projectsPage.allProjects();

    await test.step('The count, the footer and the rows agree', async () => {

        expect(projects.length).toBeGreaterThan(0);

        expect(await projectsPage.projectTotal()).toBe(projects.length);
        expect((await projectsPage.shown()).of).toBe(projects.length);

        const codes = projects.map(project => project.code);

        expect(new Set(codes).size, 'Every project has its own code').toBe(codes.length);

    });

    await test.step('Every row is complete and consistent', async () => {

        for (const project of projects) {

            const label = `${project.code} ${project.name}`;

            expect(project.code, label).toMatch(/\S/);
            expect(project.name, label).toMatch(/\S/);
            expect(projectsData.projectTypes, `${label} type`).toContain(project.type);
            expect(projectsData.statuses, `${label} status`).toContain(project.status);
            expect(project.timeline, `${label} timeline`).toMatch(TIMELINE);
            expect(project.teamLead, `${label} team lead`).toMatch(/\S/);
            expect(Number.isInteger(project.headcount) && project.headcount >= 0, `${label} headcount`).toBe(true);

            // Only a client project has a client
            if (project.type === 'Internal') expect(project.client, `${label} client`).toBe('-');
            else expect(project.client, `${label} client`).not.toBe('-');

            // An inactive project ends when it is made inactive: it has no allocations
            if (project.status === 'Inactive') expect(project.headcount, `${label} headcount`).toBe(0);

        }

    });

    await test.step('Headcount is the number of allocated people with the Employee role, not counting the project manager', async () => {

        // The manager of every project, from its Edit dialog
        const managers: Record<string, string> = {};

        for (const project of projects) {

            await projectsPage.openEditProject(project.name, project.code);

            // The dialog is filled a moment after it opens
            await expect(projectsPage.managerField, project.code).toHaveValue(/\(NF-[^)]+\)/);

            managers[project.code] = (await projectsPage.managerField.inputValue()).match(/\((NF-[^)]+)\)/)![1];

            await projectsPage.closeDialog();

        }

        await projectsPage.clearProjectFilters();

        await projectsPage.showAllocations();

        const allocations = await projectsPage.allAllocations();

        // Only people with the Employee role are counted: the roles are read from User Management
        const employeeIds = await projectsPage.activeEmployeeIds();

        for (const project of projects) {

            const employees = new Set(allocations
                .filter(row => row.project === `${project.code}: ${project.name}` && employeeIds.has(row.employeeId))
                .map(row => row.employeeId));

            employees.delete(managers[project.code]);

            expect(employees.size, `${project.code} headcount`).toBe(project.headcount);

        }

        await projectsPage.showProjects();

    });

    await test.step('Status filter shows only the projects of that status', async () => {

        await expect(projectsPage.statusFilter.locator('option')).toHaveText(['Filter by status', ...projectsData.statuses]);

        for (const status of projectsData.statuses) {

            await projectsPage.filterProjects({ status });

            const expected = projects.filter(project => project.status === status);
            const shown = await projectsPage.allProjects();

            expect(shown.map(project => project.code).sort(), status).toEqual(expected.map(project => project.code).sort());

            if (expected.length) expect(await projectsPage.projectTotal()).toBe(expected.length);
            else expect(await projectsPage.emptyMessage()).toBe(projectsData.noProjectsMessage);

        }

        await projectsPage.clearProjectFilters();

        expect(await projectsPage.projectTotal()).toBe(projects.length);

    });

    await test.step('Team Lead filter offers the leads of the projects and shows only their projects', async () => {

        const leads = [...new Set(projects.map(project => project.teamLead))];
        const options = (await projectsPage.leadFilter.locator('option').allInnerTexts()).slice(1);

        expect([...options].sort()).toEqual([...leads].sort());

        for (const lead of leads) {

            await projectsPage.filterProjects({ lead });

            const shown = await projectsPage.allProjects();

            expect(shown.length, lead).toBeGreaterThan(0);
            expect(shown.map(project => project.code).sort(), lead).toEqual(projects.filter(project => project.teamLead === lead).map(project => project.code).sort());

        }

        await projectsPage.clearProjectFilters();

    });

    await test.step('Search finds a project by a part of its name, whatever the case', async () => {

        const target = projects.find(project => project.name.length > 4)!;
        const part = target.name.slice(1, 5);

        await projectsPage.filterProjects({ search: part.toUpperCase() });

        const found = await projectsPage.allProjects();

        expect(found.map(project => project.code)).toContain(target.code);

        for (const project of found) expect(project.name.toLowerCase(), 'Search result').toContain(part.toLowerCase());

        await projectsPage.filterProjects({ search: 'zzzzqqqq' });

        expect(await projectsPage.emptyMessage()).toBe(projectsData.noProjectsMessage);

        await projectsPage.clearProjectFilters();

    });

    await test.step('Filters work together', async () => {

        const withLead = projects.find(project => project.status === 'Active')!;

        await projectsPage.filterProjects({ status: 'Active', lead: withLead.teamLead, search: withLead.name });

        const shown = await projectsPage.allProjects();

        expect(shown.map(project => project.code)).toContain(withLead.code);

        for (const project of shown) {
            expect(project.status).toBe('Active');
            expect(project.teamLead).toBe(withLead.teamLead);
            expect(project.name).toMatch(new RegExp(escapeRegExp(withLead.name), 'i'));
        }

        // A lead that does not lead a project of the other status
        await projectsPage.filterProjects({ status: 'Completed', lead: withLead.teamLead, search: '' });

        expect(await projectsPage.allProjects()).toEqual(projects.filter(project => project.status === 'Completed' && project.teamLead === withLead.teamLead));

        await projectsPage.clearProjectFilters();

        expect(await projectsPage.projectTotal()).toBe(projects.length);

    });

    await test.step('Only the Admin can manage projects and allocations', async () => {

        for (const roleName of projectsData.noAccessRoles) {

            await signInAs(navigationData.roles.find(role => role.role === roleName)!);

            expect(await sidebar.getLinkPaths(), `${roleName} menu`).not.toContain(projectsData.path);

            await page.goto(projectsData.path);

            await expect(page, `${roleName} opening the address`).not.toHaveURL(new RegExp(`${projectsData.path}$`));

        }

    });

});
