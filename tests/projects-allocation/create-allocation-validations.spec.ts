import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import type { LiveAllocationData } from '../../pages/Projectsallocationpage';
import { addDays } from '../../utils/Dateutil';

let allocation: LiveAllocationData;

test('Sync-14 | Verify create allocation validations', { tag: ['@sanity', '@regression'] }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(240000);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    await projectsPage.showAllocations();

    // The employees and projects are the ones the application has now, nothing is assumed about them
    const live = await projectsPage.liveAllocationData();

    test.skip(!live, 'Needs two active projects and two employees who have no allocation');

    allocation = live!;

    const total = await projectsPage.allocationTotal();
    const dialog = projectsPage.dialog;
    const today = new Date();

    await projectsPage.openNewAllocation();

    await test.step('Create Allocation stays disabled until every required field is filled', async () => {

        await expect(projectsPage.createAllocationButton).toBeDisabled();

        // The start date is filled with today: project, employee and percent are missing
        await projectsPage.fillAllocation({ project: allocation.project });
        await expect(projectsPage.createAllocationButton, 'Only the project').toBeDisabled();

        await projectsPage.fillAllocation({ employees: [allocation.employee] });
        await expect(projectsPage.createAllocationButton, 'Project and employee').toBeDisabled();

        await projectsPage.fillAllocation({ percent: 10 });
        await expect(projectsPage.createAllocationButton, 'Nothing is missing').toBeEnabled();

    });

    await test.step('The employee is shown with the allocation that they would have', async () => {

        await expect(dialog.getByText(/0% → 10%/)).toBeVisible();
        await expect(dialog.getByText(allocation.employeeName, { exact: true })).toBeVisible();

        await projectsPage.fillAllocation({ percent: 50 });

        await expect(dialog.getByText(/0% → 50%/)).toBeVisible();

    });

    await test.step('Without an employee nothing can be created', async () => {

        // Choosing the project again clears the employees, as they depend on the project
        await projectsPage.allocationProjectField.selectOption({ label: allocation.otherProject });

        await expect(projectsPage.createAllocationButton).toBeDisabled();

    });

    await test.step('An end date before the start date is not accepted', async () => {

        await projectsPage.fillAllocation({ employees: [allocation.employee], from: addDays(today, 10), to: addDays(today, 2) });

        await projectsPage.toField.blur();

        await expect(projectsPage.createAllocationButton).toBeDisabled();

        await expect(dialog).toContainText('Effective To cannot be earlier than Effective From.');

        // The same day is fine, one day is enough
        await projectsPage.fillAllocation({ to: addDays(today, 10) });

        await expect(projectsPage.createAllocationButton).toBeEnabled();

        await projectsPage.fillAllocation({ to: addDays(today, 11) });

        await expect(projectsPage.createAllocationButton).toBeEnabled();

        // A date that does not exist, for the end and for the start
        await projectsPage.toField.fill('31-02-2027');
        await projectsPage.toField.blur();

        await expect(dialog.getByText(/valid date in DD-MM-YYYY format/)).toBeVisible();
        await expect(projectsPage.createAllocationButton).toBeDisabled();

        await projectsPage.toField.fill('');
        await projectsPage.fromField.fill('31-02-2027');
        await projectsPage.fromField.blur();

        await expect(dialog.getByText(/valid date in DD-MM-YYYY format/)).toBeVisible();
        await expect(projectsPage.createAllocationButton).toBeDisabled();

    });

    await test.step('An employee cannot be given more than 100% of their time', async () => {

        const full = allocation.fullyAllocated;

        if (full) {

            await projectsPage.closeDialog();
            await projectsPage.openNewAllocation();

            await projectsPage.fillAllocation({ project: allocation.project, employees: [full.label], percent: 10 });

            await expect(dialog.getByText(new RegExp(`Would total ${full.total + 10}%`))).toBeVisible();
            await expect(dialog.getByText(/only 0% capacity remaining/)).toBeVisible();

            await expect(projectsPage.createAllocationButton).toBeDisabled();

        } else {

            test.info().annotations.push({ type: 'no full employee', description: 'No employee has 100% allocated at the moment: the capacity limit is checked below with an employee who is given more than the whole time' });

        }

        // An employee with free time: 100% fits, anything above it is not offered
        await projectsPage.closeDialog();
        await projectsPage.openNewAllocation();

        await projectsPage.fillAllocation({ project: allocation.project, employees: [allocation.employee], percent: 100 });

        await expect(dialog.getByText(/Would total/)).toHaveCount(0);
        await expect(projectsPage.createAllocationButton).toBeEnabled();

        expect(await projectsPage.percentField.locator('option').allInnerTexts()).not.toContain('110%');

    });

    await test.step('Nothing was created by the attempts', async () => {

        await projectsPage.closeDialog();

        expect(await projectsPage.allocationTotal()).toBe(total);

    });

});
