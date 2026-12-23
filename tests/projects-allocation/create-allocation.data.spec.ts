import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import type { LiveAllocationData } from '../../pages/Projectsallocationpage';
import { addDays, dateInputFormat } from '../../utils/Dateutil';

let allocation: LiveAllocationData;

test('Sync-14 | Verify create allocation', { tag: '@regression' }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(240000);

    const start = new Date();
    const end = addDays(start, 30);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    // The project is checked from the Projects tab: its headcount is the number of allocated employees
    const headcount = async () => {

        // The Projects tab shows what it loaded before: it is loaded again to read the current headcount
        await projectsPage.page.reload();
        await projectsPage.waitForLoaded();

        const project = (await projectsPage.allProjects()).find(item => `${item.code}: ${item.name}` === allocation.project)!;

        await projectsPage.showAllocations();

        return project.headcount;

    };

    await projectsPage.showAllocations();

    // The employees and projects are the ones the application has now, nothing is assumed about them
    const live = await projectsPage.liveAllocationData();

    test.skip(!live, 'Needs two active projects and two employees who have no allocation');

    allocation = live!;

    // What an earlier run left behind
    await projectsPage.removeAllocationsOf(allocation.employeeId, allocation.project);

    const totalBefore = await projectsPage.allocationTotal();
    const headcountBefore = await headcount();

    try {

        await test.step('Creating an allocation shows it in the list', async () => {

            await projectsPage.createAllocation({
                project: allocation.project,
                employees: [allocation.employee],
                from: start,
                to: end,
                percent: 20,
            });

            await projectsPage.filterAllocations({ search: allocation.employeeId });

            const rows = (await projectsPage.allAllocations()).filter(row => row.project === allocation.project);

            expect(rows).toEqual([{
                employee: allocation.employeeName,
                employeeId: allocation.employeeId,
                project: allocation.project,
                percent: 20,
                from: dateInputFormat(start),
                to: dateInputFormat(end),
            }]);

            await projectsPage.clearAllocationFilters();

            expect(await projectsPage.allocationTotal()).toBe(totalBefore + 1);

        });

        await test.step('The project has one more employee', async () => {

            expect(await headcount()).toBe(headcountBefore + 1);

        });

        await test.step('The allocation is found by the project filter', async () => {

            await projectsPage.filterAllocations({ project: allocation.project });

            expect((await projectsPage.allAllocations()).map(row => row.employeeId)).toContain(allocation.employeeId);

            await projectsPage.clearAllocationFilters();

        });

        await test.step('The same employee cannot be allocated twice to the project for the same dates', async () => {

            await projectsPage.openNewAllocation();

            await projectsPage.fillAllocation({ project: allocation.project, employees: [allocation.employee], percent: 10 });

            await expect(projectsPage.dialog).toContainText(`${allocation.employeeName} is already allocated to ${allocation.project.split(':')[0]} from ${dateInputFormat(start)} to ${dateInputFormat(end)}. Choose dates outside that window.`);
            await expect(projectsPage.createAllocationButton).toBeDisabled();

            // Dates after the end of the first allocation are free
            await projectsPage.fillAllocation({ from: addDays(end, 1) });

            await expect(projectsPage.dialog.getByText(/already allocated/)).toHaveCount(0);
            await expect(projectsPage.createAllocationButton).toBeEnabled();

            await projectsPage.closeDialog();

        });

        await test.step('An employee cannot get more than 100% of their time on another project', async () => {

            // 20% is taken for the period: 90% more would be 110%
            await projectsPage.openNewAllocation();

            await projectsPage.fillAllocation({ project: allocation.otherProject, employees: [allocation.employee], from: start, to: end, percent: 90 });

            await expect(projectsPage.dialog.getByText(/Would total 110%/)).toBeVisible();
            await expect(projectsPage.createAllocationButton).toBeDisabled();

            await projectsPage.closeDialog();

        });

        await test.step('An open-ended allocation has no end date', async () => {

            await projectsPage.removeAllocation(allocation.employeeId, allocation.project);

            await projectsPage.createAllocation({ project: allocation.project, employees: [allocation.employee], from: start, percent: 10 });

            await projectsPage.filterAllocations({ search: allocation.employeeId });

            const [row] = (await projectsPage.allAllocations()).filter(item => item.project === allocation.project);

            expect(row).toMatchObject({ percent: 10, from: dateInputFormat(start), to: '-' });

            await projectsPage.clearAllocationFilters();

        });

        await test.step('One allocation can be created for several employees', async () => {

            await projectsPage.removeAllocation(allocation.employeeId, allocation.project);

            await projectsPage.openNewAllocation();

            await projectsPage.fillAllocation({ project: allocation.project, employees: [allocation.employee, allocation.secondEmployee], from: start, percent: 10 });

            await projectsPage.createAllocationButton.click();

            await expect(projectsPage.toast(/Allocation.* created/)).toBeVisible();
            await expect(projectsPage.dialog).toHaveCount(0);

            await projectsPage.settle();

            for (const name of [allocation.employeeId, allocation.secondEmployeeId]) {

                await projectsPage.filterAllocations({ search: name });

                expect((await projectsPage.allAllocations()).filter(row => row.project === allocation.project), name).toHaveLength(1);

            }

            await projectsPage.clearAllocationFilters();

            expect(await projectsPage.allocationTotal()).toBe(totalBefore + 2);

        });

    } finally {

        // The allocations of the test are taken away
        await projectsPage.clearAllocationFilters().catch(() => { });

        for (const id of [allocation.employeeId, allocation.secondEmployeeId]) {
            await projectsPage.removeAllocationsOf(id, allocation.project).catch(() => { });
        }

    }

    await test.step('Nothing of the test is left', async () => {

        expect(await projectsPage.allocationTotal()).toBe(totalBefore);
        expect(await headcount()).toBe(headcountBefore);

    });

});
