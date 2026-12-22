import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import { addDays, dateInputFormat } from '../../utils/Dateutil';
import { isoDate, personName } from '../../pages/Projectsallocationpage';

test('Sync-14 | Verify new project dialog fields', { tag: '@sanity' }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    const total = await projectsPage.projectTotal();
    const dialog = projectsPage.dialog;

    await test.step('New Project opens a dialog with every field of a project', async () => {

        await projectsPage.openNewProject();

        await expect(dialog.getByRole('heading', { name: 'New Project' })).toBeVisible();

        for (const label of ['Code *', 'Name *', 'Project Type *', 'Team Lead *', 'Project Manager *', 'Start Date *', 'End Date (Optional)']) {
            await expect(dialog.getByText(label, { exact: true }), label).toBeVisible();
        }

        await expect(projectsPage.codeField).toBeVisible();
        await expect(projectsPage.nameField).toBeVisible();
        await expect(projectsPage.typeField).toBeVisible();
        await expect(projectsPage.teamLeadField).toBeVisible();
        await expect(projectsPage.managerField).toBeVisible();
        await expect(projectsPage.startField).toBeVisible();
        await expect(projectsPage.endField).toBeVisible();

        await expect(projectsPage.submitProjectButton).toHaveText('Create Project');
        await expect(projectsPage.cancelButton).toBeVisible();
        await expect(projectsPage.closeButton).toBeVisible();

        // A new project has no status to choose: it starts Active
        await expect(dialog.getByText('Status', { exact: true })).toHaveCount(0);

    });

    await test.step('The fields start empty, the project starts today and the date fields show the format', async () => {

        expect(await projectsPage.codeField.inputValue()).toBe('');
        expect(await projectsPage.nameField.inputValue()).toBe('');
        expect(await projectsPage.teamLeadField.inputValue()).toBe('');
        expect(await projectsPage.managerField.inputValue()).toBe('');
        expect(await projectsPage.startField.inputValue()).toMatch(new RegExp(`^(${dateInputFormat(new Date())}|${dateInputFormat(new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00'))})$`));
        expect(await projectsPage.endField.inputValue()).toBe('');

        await expect(projectsPage.startField).toHaveAttribute('placeholder', 'DD-MM-YYYY');
        await expect(projectsPage.endField).toHaveAttribute('placeholder', 'DD-MM-YYYY');

        // Each date also has a calendar
        await expect(dialog.locator('input[type=date]')).toHaveCount(2);

    });

    await test.step('Project Type offers Client and Internal, and only a client project has a client name', async () => {

        expect(await projectsPage.typeField.locator('option').allInnerTexts()).toEqual(['Select Project Type…', ...projectsData.projectTypes]);

        await expect(projectsPage.clientField).toHaveCount(0);

        await projectsPage.typeField.selectOption({ label: 'Client' });

        await expect(dialog.getByText('Client Name *', { exact: true })).toBeVisible();
        await expect(projectsPage.clientField).toBeVisible();

        await projectsPage.typeField.selectOption({ label: 'Internal' });

        await expect(projectsPage.clientField).toHaveCount(0);

    });

    await test.step('The code is written with capital letters', async () => {

        await projectsPage.codeField.fill('qa-code 1');

        await expect(projectsPage.codeField).toHaveValue('QA-CODE 1');

        await projectsPage.codeField.fill('');

    });

    await test.step('Team Lead and Project Manager offer the people with their employee id', async () => {

        const leads = await projectsPage.suggestions(projectsPage.teamLeadField);

        expect(leads.length).toBeGreaterThan(0);

        for (const person of leads) expect(person).toMatch(/^.+ \(NF-[^)]+\)$/);

        const lead = leads[0];

        // Typing narrows the people down to the ones with that name
        const term = personName(lead).split(' ')[0].toLowerCase();
        const narrowed = await projectsPage.suggestions(projectsPage.teamLeadField, term);

        expect(narrowed).toContain(lead);

        for (const person of narrowed) expect(person.toLowerCase()).toContain(term);

        await projectsPage.pickPersonForTest(projectsPage.teamLeadField, lead);

        await expect(projectsPage.teamLeadField).toHaveValue(lead);

        const managers = await projectsPage.suggestions(projectsPage.managerField);

        expect(managers.length).toBeGreaterThan(0);

        for (const person of managers) expect(person).toMatch(/^.+ \(NF-[^)]+\)$/);

        await projectsPage.pickPersonForTest(projectsPage.managerField, managers[0]);

        await expect(projectsPage.managerField).toHaveValue(managers[0]);

    });

    await test.step('Dates are typed or picked, and shown as DD-MM-YYYY', async () => {

        const from = addDays(new Date(), 2);
        const to = addDays(from, 100);

        await dialog.locator('input[type=date]').first().fill(isoDate(from));

        await expect(projectsPage.startField).toHaveValue(dateInputFormat(from));

        await dialog.locator('input[type=date]').nth(1).fill(isoDate(to));

        await expect(projectsPage.endField).toHaveValue(dateInputFormat(to));

    });

    await test.step('Cancel closes the dialog and creates nothing, and so does the close button', async () => {

        await projectsPage.closeDialog();

        expect(await projectsPage.projectTotal()).toBe(total);

        await projectsPage.openNewProject();

        // What was typed before is gone
        expect(await projectsPage.codeField.inputValue()).toBe('');
        expect(await projectsPage.teamLeadField.inputValue()).toBe('');

        await projectsPage.closeButton.click();

        await expect(dialog).toHaveCount(0);

        expect(await projectsPage.projectTotal()).toBe(total);

    });

});
