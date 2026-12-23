import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import type { LiveAllocationData } from '../../pages/Projectsallocationpage';
import { addDays, dateInputFormat } from '../../utils/Dateutil';

let allocation: LiveAllocationData;

test('Sync-14 | Verify edit allocation', { tag: '@regression' }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(240000);

    const start = new Date();
    const newStart = addDays(start, 1);
    const end = addDays(start, 60);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    await projectsPage.showAllocations();

    // The employees and projects are the ones the application has now, nothing is assumed about them
    const live = await projectsPage.liveAllocationData();

    test.skip(!live, 'Needs two active projects and two employees who have no allocation');

    allocation = live!;

    // What an earlier run left behind
    await projectsPage.removeAllocationsOf(allocation.employeeId, allocation.project);
    await projectsPage.removeAllocationsOf(allocation.employeeId, allocation.otherProject);

    const totalBefore = await projectsPage.allocationTotal();

    // The allocation of the employee, whatever its project
    const rowsOfEmployee = async () => {

        await projectsPage.filterAllocations({ search: allocation.employeeId });

        const rows = (await projectsPage.allAllocations()).filter(row => row.employeeId === allocation.employeeId);

        await projectsPage.clearAllocationFilters();

        return rows;

    };

    await projectsPage.createAllocation({ project: allocation.project, employees: [allocation.employee], from: start, percent: 10 });

    try {

        await test.step('The Edit dialog shows the employee, the saved values and what the allocation adds up to', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            const dialog = projectsPage.dialog;

            // The employee is shown, and cannot be changed
            await expect(dialog).toContainText(allocation.employeeName);
            await expect(dialog).toContainText(allocation.employeeId);

            await expect(projectsPage.editProjectField).toHaveValue(allocation.project);
            await expect(projectsPage.fromField).toHaveValue(dateInputFormat(start));
            await expect(projectsPage.toField).toHaveValue('');
            await expect(projectsPage.percentField).toHaveValue('10');

            await expect(dialog).toContainText('Leave blank for an open-ended assignment.');
            await expect(dialog).toContainText('Current Allocation');
            await expect(dialog).toContainText('New Allocation');
            await expect(dialog).toContainText('Total Allocation');
            await expect(dialog).toContainText(`${allocation.projectName} – 10%`);

            await expect(projectsPage.saveAllocationButton).toBeVisible();

            await projectsPage.closeDialog();

        });

        await test.step('Cancel leaves the allocation as it was', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            await projectsPage.fillAllocation({ percent: 90, to: end });

            await projectsPage.closeDialog();

            expect((await rowsOfEmployee())).toEqual([{
                employee: allocation.employeeName,
                employeeId: allocation.employeeId,
                project: allocation.project,
                percent: 10,
                from: dateInputFormat(start),
                to: '-',
            }]);

        });

        await test.step('The total of the allocations follows the percentage', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            await projectsPage.fillAllocation({ percent: 60 });

            await expect(projectsPage.dialog).toContainText(`${allocation.projectName} – 60%`);

            await expect(projectsPage.dialog.getByText('60%', { exact: true }).last()).toBeVisible();

            await projectsPage.closeDialog();

        });

        await test.step('Saving changes the percentage and the dates', async () => {

            await projectsPage.editAllocation(allocation.employeeId, allocation.project, { percent: 30, from: newStart, to: end });

            expect(await rowsOfEmployee()).toEqual([{
                employee: allocation.employeeName,
                employeeId: allocation.employeeId,
                project: allocation.project,
                percent: 30,
                from: dateInputFormat(newStart),
                to: dateInputFormat(end),
            }]);

            // Nothing new is created
            expect(await projectsPage.allocationTotal()).toBe(totalBefore + 1);

        });

        await test.step('The saved values are in the Edit dialog', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            await expect(projectsPage.fromField).toHaveValue(dateInputFormat(newStart));
            await expect(projectsPage.toField).toHaveValue(dateInputFormat(end));
            await expect(projectsPage.percentField).toHaveValue('30');

            await projectsPage.closeDialog();

        });

        await test.step('The end date can be taken away to make the allocation open ended', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            await projectsPage.toField.fill('');

            await projectsPage.saveAllocationButton.click();

            await expect(projectsPage.toast(projectsData.messages.allocation.updated)).toBeVisible();
            await expect(projectsPage.dialog).toHaveCount(0);

            await projectsPage.settle();

            expect((await rowsOfEmployee())[0]).toMatchObject({ percent: 30, to: '-' });

        });

        await test.step('An end date before the start date is not saved', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            await projectsPage.fillAllocation({ to: start });
            await projectsPage.toField.blur();

            await expect(projectsPage.dialog).toContainText('Effective To cannot be earlier than Effective From.');
            await expect(projectsPage.saveAllocationButton).toBeDisabled();

            await projectsPage.closeDialog();

        });

        await test.step('The allocation can be moved to another project', async () => {

            await projectsPage.openEditAllocation(allocation.employeeId, allocation.project);

            await projectsPage.changeAllocationProject(allocation.otherProject);

            await expect(projectsPage.editProjectField).toHaveValue(allocation.otherProject);

            await projectsPage.saveAllocationButton.click();

            await expect(projectsPage.toast(projectsData.messages.allocation.updated)).toBeVisible();
            await expect(projectsPage.dialog).toHaveCount(0);

            await projectsPage.settle();

            const rows = await rowsOfEmployee();

            expect(rows).toHaveLength(1);
            expect(rows[0]).toMatchObject({ project: allocation.otherProject, percent: 30 });

        });

    } finally {

        // The allocation of the test is taken away, whatever project it ended on
        await projectsPage.clearAllocationFilters().catch(() => { });

        await projectsPage.removeAllocationsOf(allocation.employeeId, allocation.project).catch(() => { });
        await projectsPage.removeAllocationsOf(allocation.employeeId, allocation.otherProject).catch(() => { });

    }

    await test.step('Nothing of the test is left', async () => {

        expect(await projectsPage.allocationTotal()).toBe(totalBefore);

    });

});
