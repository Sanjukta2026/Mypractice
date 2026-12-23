import { test, expect, teamLead, teamLeadData } from '../../fixtures/team-lead-fixtures';
import { waitForStableText } from '../../utils/Pageutil';

const data = teamLeadData.categories;

test('Sync-10 | Verify create, edit and delete a category', { tag: '@regression' }, async ({ page, sidebar, teamProjects, signInAs }) => {

    test.setTimeout(300000);

    const name = `${data.prefix} ${Date.now()}`;
    const editedName = `${name} Edited`;

    await signInAs(teamLead);

    await sidebar.clickLink('/team/projects');
    await teamProjects.waitForLoaded();
    await teamProjects.openCategories();

    const before = (await teamProjects.categories()).length;

    const findOnly = async (text: string) => {

        await teamProjects.searchCategory(text);

        return teamProjects.categories();

    };

    try {

        await test.step('A category cannot be created without a name', async () => {

            await teamProjects.newCategoryButton.click();

            await teamProjects.fillCategory({ description: data.description });

            // Create stays off until there is a name; if it is on, clicking must not close the dialog
            const create = teamProjects.dialog.getByRole('button', { name: 'Create Category' });

            if (await create.isEnabled()) await create.click();

            await expect(teamProjects.dialog).toBeVisible();

            await teamProjects.dialog.getByRole('button', { name: 'Cancel' }).click();

            await expect(teamProjects.dialog).toHaveCount(0);

            await teamProjects.searchCategory('');

            expect(await teamProjects.categories()).toHaveLength(before);

        });

        await test.step('A new active category appears in the list', async () => {

            await teamProjects.newCategoryButton.click();

            await teamProjects.fillCategory({ name, description: data.description, status: 'Active' });

            await teamProjects.dialog.getByRole('button', { name: 'Create Category' }).click();

            await expect(teamProjects.dialog).toHaveCount(0);

            await expect.poll(async () => (await findOnly(name)).length).toBe(1);

            expect(await teamProjects.categories()).toEqual([{ name, description: data.description, status: 'Active' }]);

            await teamProjects.searchCategory('');

            expect(await teamProjects.categories()).toHaveLength(before + 1);

        });

        await test.step('The same name cannot be used twice', async () => {

            await teamProjects.newCategoryButton.click();

            await teamProjects.fillCategory({ name, description: 'Duplicate' });

            await teamProjects.dialog.getByRole('button', { name: 'Create Category' }).click();

            // Either the dialog stays open with a message, or the category is not added again: the page is read once it settled
            await waitForStableText(page.locator('body'));

            if (await teamProjects.dialog.isVisible()) await teamProjects.dialog.getByRole('button', { name: 'Cancel' }).click();

            await expect(teamProjects.dialog).toHaveCount(0);

            expect(await findOnly(name)).toHaveLength(1);

        });

        await test.step('Editing changes the name, description and status', async () => {

            await findOnly(name);

            await teamProjects.chooseAction(name, 'Edit');

            await expect(teamProjects.dialog).toContainText('Edit Category');
            await expect(teamProjects.dialog.getByRole('textbox').first()).toHaveValue(name);
            await expect(teamProjects.dialog.getByRole('textbox').nth(1)).toHaveValue(data.description);

            await teamProjects.fillCategory({ name: editedName, description: data.editedDescription, status: 'Inactive' });

            await teamProjects.dialog.getByRole('button', { name: 'Save Changes' }).click();

            await expect(teamProjects.dialog).toHaveCount(0);

            await expect.poll(async () => (await findOnly(editedName)).length).toBe(1);

            expect(await teamProjects.categories()).toEqual([{ name: editedName, description: data.editedDescription, status: 'Inactive' }]);

        });

        await test.step('The status filter follows the edit', async () => {

            await teamProjects.categoryStatusFilter.selectOption({ label: 'Inactive' });

            await expect.poll(async () => (await findOnly(editedName)).length).toBe(1);

            await teamProjects.categoryStatusFilter.selectOption({ label: 'Active' });

            await expect.poll(async () => (await teamProjects.categories()).length).toBe(0);

            await teamProjects.categoryStatusFilter.selectOption({ index: 0 });

        });

        await test.step('The change is still there after the page is reloaded', async () => {

            await page.reload();
            await teamProjects.waitForLoaded();
            await teamProjects.openCategories();

            expect(await findOnly(editedName)).toEqual([{ name: editedName, description: data.editedDescription, status: 'Inactive' }]);

        });

        await test.step('Deleting removes the category', async () => {

            await teamProjects.chooseAction(editedName, 'Delete');

            // A confirmation may ask once more
            const confirm = page.getByRole('dialog').getByRole('button', { name: /^(Delete|Confirm|Yes)/ });

            if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) await confirm.click();

            await expect.poll(async () => (await findOnly(editedName)).length).toBe(0);

            await teamProjects.searchCategory('');

            expect(await teamProjects.categories()).toHaveLength(before);

        });

    } finally {

        // Whatever failed above, do not leave the test categories behind
        await page.reload();
        await teamProjects.waitForLoaded().catch(() => { });
        await teamProjects.openCategories().catch(() => { });
        await teamProjects.searchCategory(name).catch(() => { });

        for (let guard = 0; guard < 3; guard++) {

            const left = await teamProjects.categories().catch(() => []);

            if (left.length === 0) break;

            await teamProjects.chooseAction(left[0].name, 'Delete').catch(() => { });

            const confirm = page.getByRole('dialog').getByRole('button', { name: /^(Delete|Confirm|Yes)/ });

            if (await confirm.isVisible({ timeout: 2000 }).catch(() => false)) await confirm.click();

            await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15000 }).catch(() => { });

        }

    }

});
