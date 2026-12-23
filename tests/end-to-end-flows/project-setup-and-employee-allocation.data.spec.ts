import { test, expect, admin, projectsData } from '../../fixtures/flows-fixtures';
import { addDays, firstDayOfMonth, isoDate } from '../../utils/Dateutil';
import { personName } from '../../pages/Projectsallocationpage';

test('Sync-20 | Verify Project Setup and Employee Allocation', { tag: '@regression' }, async ({ page, sidebar, signInAs, signInWith, newEmployee, onboard, projectsPage, myProjects, eodReport }) => {

    test.setTimeout(480000);

    const employee = await newEmployee();
    const qa = projectsData.qaProject;
    const stamp = String(Date.now()).slice(-6);
    const code = `${qa.codePrefix}${stamp}`;
    const name = `${qa.namePrefix} ${stamp}`;
    const label = `${code}: ${name}`;
    const employeeLabel = `${employee.name} (NF-${employee.employeeId})`;
    // The app takes "today" from UTC: between local midnight and the morning an allocation that starts on the local day has not started yet.
    // The earlier of the two days is a start that has begun on both clocks (the employee joined on the 1st, so it cannot go before that)
    const now = new Date();
    const localDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const utcDay = new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const start = utcDay < localDay ? utcDay : localDay;
    const end = addDays(start, 60);

    test.skip(start < firstDayOfMonth(localDay), 'The UTC day is in the month before the joining date of the new employee');

    const headcount = async () => {

        // The Projects tab shows what it fetched when it was opened: it is loaded again to read the current headcount
        await page.reload();
        await projectsPage.waitForLoaded();
        await projectsPage.filterProjects({ search: name });

        const [project] = await projectsPage.allProjects();

        await projectsPage.clearProjectFilters();

        return project.headcount;

    };

    let onboarded = false;

    // The employee's own view of the projects
    const assignedProjects = async () => {

        // The first visit is the first sign in of the account
        if (!onboarded) {

            await onboard(employee);

            onboarded = true;

        } else {

            await signInWith(employee.email, employee.password);
            await expect(page).toHaveURL(/\/dashboard$/);

        }

        await sidebar.clickLink('/my-projects');
        await myProjects.waitForLoaded();

        return myProjects.rows.evaluateAll(rows => rows.map(row => (row as HTMLElement).innerText.replace(/\s+/g, ' ').trim()).filter(text => text !== ''));

    };

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    // The people the project dialog offers now
    const people = await projectsPage.livePeople();

    expect(people.leads.length, 'Team Leads to choose from').toBeGreaterThan(0);

    const lead = people.leads[0];
    const manager = people.managers.find(person => person !== lead)!;

    expect(manager, 'A Project Manager other than the Team Lead').toBeDefined();

    let allocated = false;

    try {

        await test.step('The Admin sets up a project with a Team Lead and a Project Manager', async () => {

            await projectsPage.createProject({ code: code.toLowerCase(), name, type: 'Client', client: qa.client, teamLead: lead, manager, start, end });

            await projectsPage.filterProjects({ search: name });

            const [created] = await projectsPage.allProjects();

            expect(created).toMatchObject({ code, name, client: qa.client, teamLead: personName(lead), headcount: 0, status: 'Active' });

            await projectsPage.clearProjectFilters();

        });

        await test.step('The new employee is allocated to it', async () => {

            await projectsPage.showAllocations();

            await projectsPage.createAllocation({ project: label, employees: [employeeLabel], from: start, percent: 50 });

            allocated = true;

            await projectsPage.filterAllocations({ project: label });

            const rows = await projectsPage.allAllocations();

            expect(rows, 'Allocations of the project').toHaveLength(1);
            expect(rows[0].employee).toContain(employee.name);

            await projectsPage.clearAllocationFilters();

            await projectsPage.showProjects();

            expect(await headcount(), 'Headcount counts the allocated employee').toBe(1);

            await projectsPage.showAllocations();

        });

        await test.step('The employee sees the project in My Projects and is offered it in the EOD form', async () => {

            const rows = await assignedProjects();

            expect(rows, 'One assigned project').toHaveLength(1);
            expect(rows[0]).toContain(name);
            expect(rows[0]).toContain(code);
            expect(rows[0]).toContain(qa.client);
            expect(rows[0]).toContain('Active');
            expect(rows[0]).toContain(personName(lead));

            await expect.poll(async () => eodReport.projectOptions(isoDate(new Date()))).toContain(`${code} - ${name}`);

        });

    } finally {

        await signInAs(admin);

        await sidebar.clickLink(projectsData.path);
        await projectsPage.waitForLoaded();

        await projectsPage.showAllocations();

        // The allocation goes before the employee does, and the project is made Inactive because projects cannot be deleted
        if (allocated) await projectsPage.removeAllocationsOf(employee.employeeId, label);

        await projectsPage.showProjects();
        await projectsPage.filterProjects({ search: name }).catch(() => { });

        if (await projectsPage.rowOfProject(name).count().catch(() => 0)) await projectsPage.editProject(name, { status: 'Inactive' });

    }

    await test.step('With the allocation removed the project has nobody and the employee has no project', async () => {

        await expect.poll(async () => headcount()).toBe(0);

        const rows = await assignedProjects();

        expect(rows.filter(text => text.includes(name)), 'The project is gone from My Projects').toEqual([]);

    });

});
