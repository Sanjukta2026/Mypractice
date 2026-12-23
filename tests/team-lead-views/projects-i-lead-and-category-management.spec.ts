import { test, expect, teamLead, teamLeadData } from '../../fixtures/team-lead-fixtures';

const data = teamLeadData.projects;
const categoryData = teamLeadData.categories;

test('Sync-10 | Verify projects I lead and category management', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, teamProjects, teamUtilization, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(teamLead);

    await sidebar.clickLink('/team/projects');
    await teamProjects.waitForLoaded();

    const projects = await teamProjects.projects();

    await test.step('Projects I Lead shows the assigned projects with all columns', async () => {

        await expect(teamProjects.tab('My Projects')).toBeVisible();
        await expect(teamProjects.tab('Category Management')).toBeVisible();

        expect(await teamProjects.columns()).toEqual(data.columns);

        expect(projects.length).toBeGreaterThan(0);
        expect(await teamProjects.assignedCount()).toBe(projects.length);
        expect(await teamProjects.total()).toBe(projects.length);

        for (const project of projects) {

            expect(project.code, `Code of ${project.name}`).toMatch(/\S/);
            expect(data.statusOptions, `Status of ${project.name}`).toContain(project.status);
            expect(project.startDate, `Start date of ${project.name}`).toMatch(/^\d{2}-\d{2}-\d{4}$/);
            expect(project.endDate, `End date of ${project.name}`).toMatch(/^(\d{2}-\d{2}-\d{4}|Ongoing)$/);
            expect(project.teamSize, `Team size of ${project.name}`).toBeGreaterThanOrEqual(0);

        }

    });

    await test.step('Search finds a project by name or by code and shows nothing for a stranger', async () => {

        const first = projects[0];

        await teamProjects.projectSearch.fill(first.name.toUpperCase());

        await expect.poll(async () => (await teamProjects.projects()).map(project => project.name)).toContain(first.name);

        expect((await teamProjects.projects()).every(project => project.name.toLowerCase().includes(first.name.toLowerCase()))).toBe(true);

        await teamProjects.projectSearch.fill(first.code);

        await expect.poll(async () => (await teamProjects.projects()).map(project => project.code)).toContain(first.code);

        await teamProjects.projectSearch.fill(data.noMatchSearch);

        await expect.poll(async () => (await teamProjects.projects()).length).toBe(0);

        await teamProjects.projectSearch.fill('');

        await expect.poll(async () => (await teamProjects.projects()).length).toBe(projects.length);

    });

    await test.step('Status filter keeps only the projects with that status', async () => {

        for (const status of data.statusOptions) {

            await teamProjects.projectStatusFilter.selectOption({ label: status });

            const expected = projects.filter(project => project.status === status).length;

            await expect.poll(async () => (await teamProjects.projects()).length, `${status} projects`).toBe(expected);

            expect((await teamProjects.projects()).every(project => project.status === status)).toBe(true);

        }

        await teamProjects.projectStatusFilter.selectOption({ index: 0 });

        await expect.poll(async () => (await teamProjects.projects()).length).toBe(projects.length);

    });

    await test.step('Opening a project shows its details and the employees assigned to it', async () => {

        for (const project of projects) {

            await teamProjects.projectLink(project.name).click();

            await expect.poll(async () => (await teamProjects.projectDetails())?.name).toBe(project.name);

            const details = (await teamProjects.projectDetails())!;

            expect(details.client).toBe(project.client);
            expect(details.status).toBe(project.status);
            expect(details.startDate).toBe(project.startDate);
            expect(details.endDate).toBe(project.endDate);
            expect(details.employees, `Assigned employees of ${project.name}`).toHaveLength(project.teamSize);

            await teamProjects.closeDetails();

        }

    });

    await test.step('Team Utilization lets the Team Lead pick exactly the projects they lead', async () => {

        await sidebar.clickLink('/team/utilization');
        await teamUtilization.waitForLoaded();

        const options = (await teamUtilization.projectFilter.locator('option').allInnerTexts()).filter(option => option !== 'All my projects');

        expect(options.sort()).toEqual(projects.map(project => `${project.code} — ${project.name}`).sort());

    });

    await test.step('Category Management lists the categories with their status', async () => {

        await sidebar.clickLink('/team/projects');
        await teamProjects.waitForLoaded();
        await teamProjects.openCategories();

        await expect(teamProjects.newCategoryButton).toBeVisible();
        await expect(teamProjects.main).toContainText('Existing Categories');

        expect(await teamProjects.columns()).toEqual(categoryData.columns);

        const categories = await teamProjects.categories();

        expect(categories.length).toBeGreaterThan(0);
        expect(await teamProjects.total()).toBe(categories.length);

        for (const category of categories) {

            expect(category.description, `Description of ${category.name}`).toMatch(/\S/);
            expect(['Active', 'Inactive'], `Status of ${category.name}`).toContain(category.status);

        }

        expect(new Set(categories.map(category => category.name.toLowerCase())).size, 'Category names are unique').toBe(categories.length);

        // Every category has an Edit and a Delete action
        await teamProjects.actionsButton(categories[0].name).click();

        await expect(page.getByRole('menuitem')).toHaveText(categoryData.actions);

        await page.keyboard.press('Escape');

    });

    await test.step('Categories can be searched by name and description and filtered by status', async () => {

        const categories = await teamProjects.categories();
        const first = categories[0];

        await teamProjects.searchCategory(first.name.toLowerCase());

        expect((await teamProjects.categories()).map(category => category.name)).toContain(first.name);

        // The first word of the description finds the category as well
        await teamProjects.searchCategory(first.description.split(' ')[0]);

        expect((await teamProjects.categories()).map(category => category.name)).toContain(first.name);

        await teamProjects.searchCategory(data.noMatchSearch);

        await expect(teamProjects.main).toContainText('No matching categories found.');
        expect(await teamProjects.categories()).toHaveLength(0);

        await teamProjects.searchCategory('');

        for (const status of ['Active', 'Inactive']) {

            await teamProjects.categoryStatusFilter.selectOption({ label: status });

            await expect.poll(async () => (await teamProjects.categories()).length, `${status} categories`).toBe(categories.filter(category => category.status === status).length);

        }

        await teamProjects.categoryStatusFilter.selectOption({ index: 0 });

        await expect.poll(async () => (await teamProjects.categories()).length).toBe(categories.length);

    });

    await test.step('New Category dialog can be cancelled without adding anything', async () => {

        const before = (await teamProjects.categories()).length;

        await teamProjects.newCategoryButton.click();

        await expect(teamProjects.dialog).toBeVisible();
        await expect(teamProjects.dialog).toContainText('New Category');
        await expect(teamProjects.dialog.getByRole('button', { name: 'Create Category' })).toBeVisible();

        await teamProjects.fillCategory({ name: 'Never saved' });

        await teamProjects.dialog.getByRole('button', { name: 'Cancel' }).click();

        await expect(teamProjects.dialog).toHaveCount(0);

        expect(await teamProjects.categories()).toHaveLength(before);

        await expect(teamProjects.categoryRow('Never saved')).toHaveCount(0);

    });

});
