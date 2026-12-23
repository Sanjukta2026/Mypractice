import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import { addDays } from '../../utils/Dateutil';
import { personName } from '../../pages/Projectsallocationpage';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 1 Dec 2026, the way the list writes a date
const listDate = (date: Date) => `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;

test('Sync-14 | Verify create project', { tag: '@regression' }, async ({ page, sidebar, projectsPage, pocPage, signInAs }) => {

    test.setTimeout(300000);

    const qa = projectsData.qaProject;
    const stamp = String(Date.now()).slice(-6);
    const code = `${qa.codePrefix}${stamp}`;
    const name = `${qa.namePrefix} ${stamp}`;
    const start = new Date();
    const end = addDays(start, 90);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    // The people are the ones the project dialog offers now
    const people = await projectsPage.livePeople();

    expect(people.leads.length, 'Team Leads to choose from').toBeGreaterThan(0);
    expect(people.managers.length, 'Project Managers to choose from').toBeGreaterThan(0);

    const lead = people.leads[0];
    // The Team Lead and the Project Manager of a project cannot be the same person
    const manager = people.managers.find(label => label !== lead)!;

    expect(manager, 'A Project Manager other than the Team Lead').toBeDefined();

    const before = await projectsPage.allProjects();

    try {

        await test.step('Creating a project shows it in the list as an Active project with nobody allocated', async () => {

            await projectsPage.createProject({
                code: code.toLowerCase(),
                name,
                type: 'Client',
                client: qa.client,
                teamLead: lead,
                manager: manager,
                start,
                end,
            });

            await projectsPage.filterProjects({ search: name });

            const [created] = await projectsPage.allProjects();

            expect(created).toEqual({
                code,
                name,
                type: 'Client',
                client: qa.client,
                timeline: `${listDate(start)}–${listDate(end)}`,
                teamLead: personName(lead),
                headcount: 0,
                status: 'Active',
            });

            await projectsPage.clearProjectFilters();

            expect(await projectsPage.projectTotal()).toBe(before.length + 1);

            // The other projects are as they were
            const after = await projectsPage.allProjects();

            expect(after.filter(project => project.code !== code)).toEqual(before);

        });

        await test.step('The saved project has the values that were entered', async () => {

            await projectsPage.filterProjects({ search: name });

            await projectsPage.openEditProject(name);

            expect(await projectsPage.projectFormValues()).toEqual({
                code,
                name,
                type: 'Client',
                client: qa.client,
                teamLead: lead,
                manager: manager,
                start: `${String(start.getDate()).padStart(2, '0')}-${String(start.getMonth() + 1).padStart(2, '0')}-${start.getFullYear()}`,
                end: `${String(end.getDate()).padStart(2, '0')}-${String(end.getMonth() + 1).padStart(2, '0')}-${end.getFullYear()}`,
            });

            await expect(projectsPage.statusField).toHaveValue('ACTIVE');

            await projectsPage.closeDialog();

            await projectsPage.clearProjectFilters();

        });

        await test.step('The project is found by the Active filter and by its Team Lead', async () => {

            await projectsPage.filterProjects({ status: 'Active' });

            expect((await projectsPage.allProjects()).map(project => project.code)).toContain(code);

            await projectsPage.filterProjects({ status: '', lead: personName(lead) });

            expect((await projectsPage.allProjects()).map(project => project.code)).toContain(code);

            await projectsPage.clearProjectFilters();

        });

        await test.step('The project can be allocated to', async () => {

            await projectsPage.showAllocations();

            expect(await projectsPage.allocationProjectFilter.locator('option').allInnerTexts()).toContain(`${code}: ${name}`);

            await projectsPage.openNewAllocation();

            expect(await projectsPage.allocationProjectField.locator('option').allInnerTexts()).toContain(`${code}: ${name}`);

            await projectsPage.closeDialog();

            await projectsPage.showProjects();

        });

        await test.step('A project without a Status Report POC is listed on the POC page', async () => {

            await sidebar.clickLink(projectsData.pocPath);
            await pocPage.waitForLoaded();

            const row = (await pocPage.coverage()).find(item => item.code === code);

            expect(row, 'The new project is on the POC page').toBeDefined();

            expect(row!.project).toBe(name);
            expect(row!.status).toBe('Active');
            expect(row!.reason).toMatch(/No POC set/i);

            await sidebar.clickLink(projectsData.path);
            await projectsPage.waitForLoaded();

        });

    } finally {

        // Projects cannot be deleted: the test project is made Inactive so it is out of the way
        await projectsPage.clearProjectFilters().catch(() => { });

        await projectsPage.filterProjects({ search: name }).catch(() => { });

        if (await projectsPage.rowOfProject(name).count().catch(() => 0)) {
            await projectsPage.editProject(name, { status: 'Inactive' }).catch(() => { });
        }

    }

    await test.step('The project made Inactive stays in the list, but is not allocatable or listed on the POC page', async () => {

        await projectsPage.filterProjects({ search: name });

        const [closed] = await projectsPage.allProjects();

        expect(closed.status).toBe('Inactive');

        await projectsPage.clearProjectFilters();

        await projectsPage.showAllocations();
        await projectsPage.openNewAllocation();

        expect(await projectsPage.allocationProjectField.locator('option').allInnerTexts()).not.toContain(`${code}: ${name}`);

        await projectsPage.closeDialog();

        await sidebar.clickLink(projectsData.pocPath);

        // The page shows what it fetched when it was opened before: a reload shows the projects now
        await page.reload();
        await pocPage.waitForLoaded();

        expect((await pocPage.coverage()).map(item => item.code)).not.toContain(code);

    });

});
