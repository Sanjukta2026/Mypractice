import { test, expect, admin, projectsData } from '../../fixtures/projects-fixtures';
import { personName } from '../../pages/Projectsallocationpage';
import { addDays, dateInputFormat } from '../../utils/Dateutil';

const messages = projectsData.messages;

// Dates are worked out from today, so the checks hold on any day
const start = new Date();
const typed = (offset: number) => dateInputFormat(addDays(start, offset));

test('Sync-14 | Verify create project validations', { tag: ['@sanity', '@regression'] }, async ({ sidebar, projectsPage, signInAs }) => {

    test.setTimeout(180000);

    await signInAs(admin);

    await sidebar.clickLink(projectsData.path);
    await projectsPage.waitForLoaded();

    const projects = await projectsPage.allProjects();
    // The people are the ones the project dialog offers now
    const people = await projectsPage.livePeople();

    expect(people.leads.length, 'Team Leads to choose from').toBeGreaterThan(0);
    expect(people.managers.length, 'Project Managers to choose from').toBeGreaterThan(0);

    const lead = people.leads[0];
    // The Team Lead and the Project Manager of a project cannot be the same person
    const manager = people.managers.find(label => label !== lead)!;

    expect(manager, 'A Project Manager other than the Team Lead').toBeDefined();

    const dialog = projectsPage.dialog;

    await projectsPage.openNewProject();

    await test.step('Create Project with nothing filled shows what is required', async () => {

        await projectsPage.submitProjectButton.click();

        await expect(dialog).toContainText(messages.summary);

        for (const message of [messages.code, messages.name, messages.type, messages.teamLead, messages.manager]) {
            await expect(dialog.getByText(message, { exact: true }), message).toBeVisible();
        }

        // The start date is filled with today, so it is not one of the missing fields
        await expect(dialog.getByText(/valid date/i)).toHaveCount(0);

        // Nothing is created and the dialog stays open
        await expect(dialog).toContainText('New Project');

    });

    await test.step('A client project also needs a client name', async () => {

        await projectsPage.typeField.selectOption({ label: 'Client' });

        await expect(dialog.getByText(messages.client, { exact: true })).toBeVisible();

        await expect(dialog.getByText(messages.type, { exact: true })).toHaveCount(0);

        // An internal project does not
        await projectsPage.typeField.selectOption({ label: 'Internal' });

        await expect(dialog.getByText(messages.client, { exact: true })).toHaveCount(0);

    });

    await test.step('Each message goes away when its field is filled', async () => {

        await projectsPage.fillProject({ code: 'QA-VALID' });
        await expect(dialog.getByText(messages.code, { exact: true })).toHaveCount(0);

        await projectsPage.fillProject({ name: 'QA validation' });
        await expect(dialog.getByText(messages.name, { exact: true })).toHaveCount(0);

        await projectsPage.fillProject({ teamLead: lead });
        await expect(dialog.getByText(messages.teamLead, { exact: true })).toHaveCount(0);

        await projectsPage.fillProject({ manager: manager });
        await expect(dialog.getByText(messages.manager, { exact: true })).toHaveCount(0);

    });

    await test.step('The same person cannot be Team Lead and Project Manager', async () => {

        await projectsPage.fillProject({ manager: lead });
        await projectsPage.submitProjectButton.click();

        await expect(dialog).toContainText(`${personName(lead)} cannot be both the Team Lead and the Project Manager of the same project.`);

        // Back to a different manager: nothing is submitted, the form is not complete yet
        await projectsPage.fillProject({ manager });

        await expect(projectsPage.managerField).toHaveValue(manager);

    });

    await test.step('Start Date needs a valid date', async () => {

        await projectsPage.startField.fill('');
        await projectsPage.submitProjectButton.click();

        await expect(dialog.getByText(messages.startRequired, { exact: true })).toBeVisible();

        // A date that does not exist
        await projectsPage.startField.fill('31-02-2026');
        await projectsPage.submitProjectButton.click();

        await expect(dialog.getByText(messages.invalidDate, { exact: true })).toBeVisible();

        // Part of a date
        await projectsPage.startField.fill('21-1');
        await projectsPage.submitProjectButton.click();

        await expect(dialog.getByText(messages.invalidDate, { exact: true })).toBeVisible();

        // The field takes only numbers
        await projectsPage.startField.fill('not a date');

        await expect(projectsPage.startField).toHaveValue('');

        await projectsPage.startField.fill(typed(0));
        await projectsPage.submitProjectButton.click();

        await expect(dialog.getByText(messages.invalidDate)).toHaveCount(0);
        await expect(dialog.getByText(messages.startRequired)).toHaveCount(0);

    });

    await test.step('End Date has to be after the Start Date', async () => {

        await projectsPage.endField.fill(typed(-20));
        await projectsPage.endField.blur();

        await expect(dialog.getByText(messages.endBeforeStart).first()).toBeVisible();

        await projectsPage.endField.fill(typed(0));
        await projectsPage.endField.blur();

        await expect(dialog.getByText(messages.endBeforeStart).first(), 'The same day is not after the start').toBeVisible();

        await projectsPage.endField.fill(typed(1));
        await projectsPage.endField.blur();

        await expect(dialog.getByText(messages.endBeforeStart)).toHaveCount(0);

        // The end date is optional
        await projectsPage.endField.fill('');
        await projectsPage.endField.blur();

        await expect(dialog.getByText(messages.endBeforeStart)).toHaveCount(0);

    });

    await test.step('A code that is already used is refused', async () => {

        const used = projects[0];

        await projectsPage.fillProject({ code: used.code });

        await projectsPage.submitProjectButton.click();

        await expect(dialog).toContainText(messages.duplicateCode);
        await expect(dialog).toContainText('New Project');

        // The same code with other letters is the same code
        await projectsPage.fillProject({ code: used.code.toLowerCase() });

        await projectsPage.submitProjectButton.click();

        await expect(dialog).toContainText(messages.duplicateCode);

    });

    await test.step('Nothing was created by the refused attempts', async () => {

        await projectsPage.closeDialog();

        expect(await projectsPage.projectTotal()).toBe(projects.length);
        expect(await projectsPage.allProjects()).toEqual(projects);

    });

});
