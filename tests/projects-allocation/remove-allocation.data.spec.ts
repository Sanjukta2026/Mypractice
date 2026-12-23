import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import type { LiveAllocationData } from '../../pages/Projectsallocationpage';
import { dateInputFormat } from '../../utils/Dateutil';

let allocation: LiveAllocationData;

test('Sync-14 | Verify remove allocation', { tag: '@regression' }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(240000);

    const start = new Date();

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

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

    await projectsPage.createAllocation({ project: allocation.project, employees: [allocation.employee], from: start, percent: 40 });

    try {

        await test.step('The allocation is in the list and counted in the headcount', async () => {

            expect(await projectsPage.allocationTotal()).toBe(totalBefore + 1);
            expect(await headcount()).toBe(headcountBefore + 1);

        });

        await test.step('Remove asks to confirm, and Cancel keeps the allocation', async () => {

            await projectsPage.allocationRow(allocation.employeeId, allocation.project).getByRole('button', { name: 'Remove' }).click();

            const dialog = projectsPage.dialog;

            await expect(dialog.getByRole('heading', { name: 'Remove Allocation' })).toBeVisible();
            await expect(dialog).toContainText(`Remove ${allocation.employeeName} from ${allocation.projectName}?`);

            await expect(dialog.getByRole('button', { name: 'Remove', exact: true })).toBeVisible();

            await projectsPage.closeDialog();

            await expect(projectsPage.allocationRow(allocation.employeeId, allocation.project)).toHaveCount(1);
            expect(await projectsPage.allocationTotal()).toBe(totalBefore + 1);

        });

        await test.step('Removing the allocation takes it out of the list', async () => {

            await projectsPage.removeAllocation(allocation.employeeId, allocation.project);

            await projectsPage.filterAllocations({ search: allocation.employeeId });

            expect((await projectsPage.allAllocations()).filter(row => row.project === allocation.project)).toEqual([]);

            await projectsPage.clearAllocationFilters();

            expect(await projectsPage.allocationTotal()).toBe(totalBefore);

        });

        await test.step('The project has one employee less', async () => {

            expect(await headcount()).toBe(headcountBefore);

        });

        await test.step('The other allocations are as they were and the employee can be allocated again', async () => {

            await projectsPage.openNewAllocation();

            await projectsPage.fillAllocation({ project: allocation.project, employees: [allocation.employee], from: start, percent: 40 });

            await expect(projectsPage.dialog.getByText(/already allocated/)).toHaveCount(0);
            await expect(projectsPage.createAllocationButton).toBeEnabled();

            await expect(projectsPage.dialog.getByText(/0% → 40%/)).toBeVisible();

            await projectsPage.closeDialog();

        });

        await test.step('A removed allocation stays removed after the page is opened again', async () => {

            await projectsPage.page.reload();
            await projectsPage.waitForLoaded();
            await projectsPage.showAllocations();

            await projectsPage.filterAllocations({ search: allocation.employeeId });

            expect((await projectsPage.allAllocations()).filter(row => row.project === allocation.project && row.from === dateInputFormat(start))).toEqual([]);

            await projectsPage.clearAllocationFilters();

        });

    } finally {

        await projectsPage.clearAllocationFilters().catch(() => { });
        await projectsPage.removeAllocationsOf(allocation.employeeId, allocation.project).catch(() => { });

    }

});
