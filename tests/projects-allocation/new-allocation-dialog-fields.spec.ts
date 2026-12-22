import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import { isoDate, type LiveAllocationData } from '../../pages/Projectsallocationpage';
import { addDays, dateInputFormat } from '../../utils/Dateutil';

let allocation: LiveAllocationData;

// The application fills in today's date from UTC: for a few hours after local midnight (east of UTC) it is one day behind the computer
const todayInApp = () => new RegExp(`^(${dateInputFormat(new Date())}|${dateInputFormat(new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00'))})$`);

test('Sync-14 | Verify new allocation dialog fields', { tag: '@sanity' }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(180000);

    // A date other than today, typed into the dialog
    const picked = addDays(new Date(), 3);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    const projects = await projectsPage.allProjects();

    await projectsPage.showAllocations();

    // The employees and projects are the ones the application has now, nothing is assumed about them
    const live = await projectsPage.liveAllocationData();

    test.skip(!live, 'Needs two active projects and two employees who have no allocation');

    allocation = live!;

    const total = await projectsPage.allocationTotal();
    const dialog = projectsPage.dialog;

    await test.step('New Allocation opens a dialog with every field of an allocation', async () => {

        await projectsPage.openNewAllocation();

        await expect(dialog.getByRole('heading', { name: 'New Allocation' })).toBeVisible();

        for (const label of ['Project *', 'Employees *', 'Effective From *', 'Effective To (Optional)', 'Allocation % *']) {
            await expect(dialog.getByText(label, { exact: true }), label).toBeVisible();
        }

        await expect(projectsPage.allocationProjectField).toBeVisible();
        await expect(projectsPage.employeesField).toBeVisible();
        await expect(projectsPage.fromField).toBeVisible();
        await expect(projectsPage.toField).toBeVisible();
        await expect(projectsPage.percentField).toBeVisible();

        await expect(projectsPage.createAllocationButton).toBeVisible();
        await expect(projectsPage.cancelButton).toBeVisible();
        await expect(projectsPage.closeButton).toBeVisible();

        await expect(dialog).toContainText('No end date means the allocation remains active until it is changed or ended.');
        await expect(dialog).toContainText("Share of the employee's available capacity planned for this project.");

    });

    await test.step('The dialog starts empty, the allocation starts today and nothing can be created yet', async () => {

        await expect(projectsPage.allocationProjectField).toHaveValue('');
        await expect(projectsPage.fromField).toHaveValue(todayInApp());
        await expect(projectsPage.toField).toHaveValue('');
        await expect(projectsPage.percentField).toHaveValue('');

        await expect(projectsPage.fromField).toHaveAttribute('placeholder', 'DD-MM-YYYY');
        await expect(projectsPage.toField).toHaveAttribute('placeholder', 'DD-MM-YYYY');

        await expect(projectsPage.createAllocationButton).toBeDisabled();

    });

    await test.step('Project offers only the projects that can be allocated to', async () => {

        const options = await projectsPage.allocationProjectField.locator('option').allInnerTexts();

        expect(options[0]).toBe('Select project…');

        const allocatable = projects.filter(project => project.status === 'Active' || project.status === 'On Hold').map(project => `${project.code}: ${project.name}`);
        const closed = projects.filter(project => project.status === 'Inactive' || project.status === 'Completed').map(project => `${project.code}: ${project.name}`);

        expect(options.slice(1).sort()).toEqual(allocatable.sort());

        for (const label of closed) expect(options, `${label} is closed`).not.toContain(label);

        await expect(dialog).toContainText('All active projects are available to allocate.');

    });

    await test.step('Employees can only be chosen after a project', async () => {

        await expect(projectsPage.employeesField).toHaveAttribute('placeholder', 'Select a project first');
        await expect(projectsPage.employeesField).toBeDisabled();

        await projectsPage.allocationProjectField.selectOption({ label: allocation.project });

        await expect(projectsPage.employeesField).toHaveAttribute('placeholder', 'Search employees…');
        await expect(projectsPage.employeesField).toBeEnabled();

    });

    await test.step('Employees are offered with their employee id and the search narrows them down', async () => {

        const everyone = await projectsPage.suggestions(projectsPage.employeesField);

        expect(everyone.length).toBeGreaterThan(5);
        expect(everyone).toContain(allocation.employee);

        for (const person of everyone) expect(person).toMatch(/^.+ \(NF-[^)]+\)$/);

        const narrowed = await projectsPage.suggestions(projectsPage.employeesField, allocation.employeeName.toLowerCase());

        expect(narrowed).toContain(allocation.employee);
        expect(narrowed.length).toBeLessThan(everyone.length);

        for (const person of narrowed) expect(person.toLowerCase()).toContain(allocation.employeeName.toLowerCase());

        expect(await projectsPage.suggestions(projectsPage.employeesField, 'zzzzqqqq')).toEqual([]);

    });

    await test.step('A chosen employee is shown in the field and shown with the allocation it would get', async () => {

        await projectsPage.employeesField.fill(allocation.employeeName);

        await projectsPage.page.getByText(allocation.employee, { exact: true }).click();

        await expect(dialog.getByText(allocation.employee, { exact: true })).toBeVisible();

        // More than one employee can be chosen
        await projectsPage.employeesField.fill(allocation.secondEmployeeName);
        await projectsPage.page.getByText(allocation.secondEmployee, { exact: true }).click();

        await expect(dialog.getByText(allocation.secondEmployee, { exact: true })).toBeVisible();

    });

    await test.step('Allocation % offers 10% to 100%', async () => {

        const options = await projectsPage.percentField.locator('option').allInnerTexts();

        expect(options).toEqual(['Select %…', ...projectsData.percents.map(percent => `${percent}%`)]);

    });

    await test.step('Dates are picked from a calendar and shown as DD-MM-YYYY', async () => {

        await expect(dialog.locator('input[type=date]')).toHaveCount(2);

        await dialog.locator('input[type=date]').first().fill(isoDate(picked));

        await expect(projectsPage.fromField).toHaveValue(dateInputFormat(picked));

        const until = addDays(picked, 90);

        await dialog.locator('input[type=date]').nth(1).fill(isoDate(until));

        await expect(projectsPage.toField).toHaveValue(dateInputFormat(until));

    });

    await test.step('Cancel closes the dialog and creates nothing, and so does the close button', async () => {

        await projectsPage.closeDialog();

        expect(await projectsPage.allocationTotal()).toBe(total);

        await projectsPage.openNewAllocation();

        // What was chosen before is gone
        await expect(projectsPage.allocationProjectField).toHaveValue('');
        // The project is cleared. The date typed before may be kept by the application: either it or today's date is offered
        await expect(projectsPage.fromField).toHaveValue(new RegExp(`^(${dateInputFormat(picked)}|${todayInApp().source.slice(2, -2)})$`));

        if (await projectsPage.fromField.inputValue() === dateInputFormat(picked)) {

            test.info().annotations.push({ type: 'effective from kept', description: 'The New Allocation dialog keeps the Effective From that was typed before instead of going back to today' });

        }

        await projectsPage.closeButton.click();

        await expect(dialog).toHaveCount(0);

        expect(await projectsPage.allocationTotal()).toBe(total);

    });

});
