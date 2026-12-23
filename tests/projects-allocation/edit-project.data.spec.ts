import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import { addDays } from '../../utils/Dateutil';
import { personName } from '../../pages/Projectsallocationpage';

const edit = projectsData.editProject;

test('Sync-14 | Verify edit project', { tag: '@regression' }, async ({ page, sidebar, projectsPage, pocPage, signInAs }) => {

    test.setTimeout(420000);

    const start = new Date();
    const end = addDays(start, 60);
    const newEnd = addDays(start, 120);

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
    const otherLead = people.leads.find(label => label !== lead && label !== manager);

    test.skip(!otherLead, 'Needs two people to choose a Team Lead from');

    // Projects cannot be deleted, so the same project is edited every time: it is made if it is not there yet
    const baseline = {
        name: edit.name,
        type: 'Client' as const,
        client: edit.client,
        teamLead: lead,
        manager: manager,
        start,
        end,
        status: 'Active' as const,
    };

    const find = async (name: string) => {

        await projectsPage.filterProjects({ search: name });

        return (await projectsPage.allProjects()).find(project => project.code === edit.code && project.name === name);

    };

    // Back to the first values, whatever name the project has now
    const reset = async () => {

        await projectsPage.clearProjectFilters();

        const known = [edit.newName, edit.name];

        for (const name of known) {

            if (await find(name)) {

                await projectsPage.editProject(name, baseline);

                await projectsPage.clearProjectFilters();

                return true;

            }

        }

        await projectsPage.clearProjectFilters();

        return false;

    };

    if (!await reset()) {
        // A new project starts Active: the dialog has no status
        const { status, ...fields } = baseline;

        await projectsPage.createProject({ code: edit.code, ...fields });
    }

    try {

        await test.step('The project starts as Active with the values that were saved', async () => {

            const project = await find(edit.name);

            expect(project).toMatchObject({
                code: edit.code,
                name: edit.name,
                type: 'Client',
                client: edit.client,
                teamLead: personName(lead),
                status: 'Active',
            });

            await projectsPage.openEditProject(edit.name);

            expect(await projectsPage.projectFormValues()).toMatchObject({ code: edit.code, name: edit.name, client: edit.client, teamLead: lead, manager: manager });

            // The code is what identifies the project: it is not changed
            await expect(projectsPage.statusField).toHaveValue('ACTIVE');

            await projectsPage.closeDialog();

        });

        await test.step('Cancel leaves the project as it was', async () => {

            await projectsPage.openEditProject(edit.name);

            await projectsPage.fillProject({ name: 'Not saved', client: 'Not saved', status: 'Completed' });

            await projectsPage.closeDialog();

            expect(await find(edit.name)).toMatchObject({ name: edit.name, client: edit.client, status: 'Active' });

        });

        await test.step('Saving changes the name, client, team lead, end date and status', async () => {

            await projectsPage.editProject(edit.name, {
                name: edit.newName,
                client: edit.newClient,
                teamLead: otherLead!,
                end: newEnd,
                status: 'On Hold',
            });

            expect(await find(edit.name), 'The old name is gone').toBeUndefined();

            const project = await find(edit.newName);

            expect(project).toMatchObject({
                code: edit.code,
                name: edit.newName,
                client: edit.newClient,
                teamLead: personName(otherLead!),
                status: 'On Hold',
            });

            // The end date of the timeline is the new one
            expect(project!.timeline).toContain(`${newEnd.getDate()} `);
            expect(project!.timeline).toContain(String(newEnd.getFullYear()));

        });

        await test.step('The saved values are in the Edit dialog and in the filters', async () => {

            await projectsPage.openEditProject(edit.newName);

            expect(await projectsPage.projectFormValues()).toMatchObject({
                code: edit.code,
                name: edit.newName,
                client: edit.newClient,
                teamLead: otherLead!,
                manager: manager,
            });

            await expect(projectsPage.statusField).toHaveValue('ON_HOLD');

            await projectsPage.closeDialog();
            await projectsPage.clearProjectFilters();

            await projectsPage.filterProjects({ status: 'On Hold' });

            expect((await projectsPage.allProjects()).map(item => item.code)).toContain(edit.code);

            await projectsPage.filterProjects({ status: 'Active' });

            expect((await projectsPage.allProjects()).map(item => item.code)).not.toContain(edit.code);

            await projectsPage.filterProjects({ status: '', lead: personName(otherLead!) });

            expect((await projectsPage.allProjects()).map(item => item.code)).toContain(edit.code);

            await projectsPage.clearProjectFilters();

        });

        await test.step('An On Hold project without a POC is still listed on the POC page, with the new name', async () => {

            await sidebar.clickLink(projectsData.pocPath);
            await page.reload();
            await pocPage.waitForLoaded();

            const row = (await pocPage.coverage()).find(item => item.code === edit.code);

            expect(row, 'The project is on the POC page').toBeDefined();
            expect(row).toMatchObject({ project: edit.newName, status: 'On Hold' });

        });

        await test.step('An Internal project has no client', async () => {

            await sidebar.clickLink(projectsData.path);
            await projectsPage.waitForLoaded();

            await projectsPage.editProject(edit.newName, { type: 'Internal' });

            expect(await find(edit.newName)).toMatchObject({ type: 'Internal', client: '-' });

            await projectsPage.openEditProject(edit.newName);

            await expect(projectsPage.clientField).toHaveCount(0);

            await projectsPage.closeDialog();

        });

        await test.step('A Completed project is not listed on the POC page and cannot be allocated to', async () => {

            await projectsPage.editProject(edit.newName, { status: 'Completed' });

            expect(await find(edit.newName)).toMatchObject({ status: 'Completed' });

            await projectsPage.clearProjectFilters();

            await projectsPage.showAllocations();
            await projectsPage.openNewAllocation();

            expect(await projectsPage.allocationProjectField.locator('option').allInnerTexts()).not.toContain(`${edit.code}: ${edit.newName}`);

            await projectsPage.closeDialog();

            await sidebar.clickLink(projectsData.pocPath);
            await page.reload();
            await pocPage.waitForLoaded();

            expect((await pocPage.coverage()).map(item => item.code)).not.toContain(edit.code);

        });

    } finally {

        // Back to the first name, and out of the way
        await sidebar.clickLink(projectsData.path).catch(() => { });
        await projectsPage.waitForLoaded().catch(() => { });

        await projectsPage.clearProjectFilters().catch(() => { });

        for (const name of [edit.newName, edit.name]) {

            await projectsPage.filterProjects({ search: name }).catch(() => { });

            if (await projectsPage.rowOfProject(name).count().catch(() => 0)) {
                await projectsPage.editProject(name, { name: edit.name, status: 'Inactive' }).catch(() => { });
                break;
            }

        }

    }

});
