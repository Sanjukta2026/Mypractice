import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

const categories = orgData.categories;

test('Sync-16 | Verify Add and Rename Daily Log Category', { tag: '@regression' }, async ({ page, signInAs, sidebar, orgMasters }) => {

    test.setTimeout(180000);

    const stamp = Date.now();
    const name = `${orgData.qaPrefix} Category ${stamp}`;
    const renamed = `${name} Renamed`;

    // A scope the Employee form does not use, and a non-productive one, so the choices of the dialog are what is checked
    const scope = 'Bench Log';

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

    await orgMasters.openCategories();

    try {

        await test.step('The Add category dialog needs a name', async () => {

            await orgMasters.main.getByRole('button', { name: categories.addButton, exact: true }).click();

            await expect(orgMasters.dialog.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();

            await expect(orgMasters.categoryScopeField.locator('option')).toHaveText(categories.scopes.map(value => categories.dialogScopes[value as keyof typeof categories.dialogScopes]));

            await orgMasters.dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

            await expect(orgMasters.dialog).toHaveCount(0);

        });

        await test.step('A category is added with its scope and productivity', async () => {

            await orgMasters.addCategory({ name, scope, productive: false });

            const row = (await orgMasters.allCategories()).find(category => category.name === name);

            expect(row, 'the category is in the list').toBeDefined();

            expect(row).toMatchObject({ scope, productive: categories.nonProductive, status: 'Active' });

        });

        await test.step('It is listed under its own scope only', async () => {

            for (const filter of categories.scopeFilters) {

                await orgMasters.filterScope(filter);

                const listed = (await orgMasters.allCategories()).some(category => category.name === name);

                expect(listed, `${name} under ${filter}`).toBe(filter === 'All' || filter === scope);

            }

            await orgMasters.filterScope('All');

        });

        await test.step('Rename gives the category its new name and keeps everything else', async () => {

            await orgMasters.renameCategory(name, renamed);

            await expect.poll(async () => (await orgMasters.allCategories()).map(category => category.name)).toContain(renamed);

            const all = await orgMasters.allCategories();

            expect(all.some(category => category.name === name), 'the old name is gone').toBe(false);

            expect(all.find(category => category.name === renamed)).toMatchObject({ scope, productive: categories.nonProductive, status: 'Active' });

        });

        await test.step('The new name is kept when the page is loaded again', async () => {

            await page.reload();

            await orgMasters.waitForLoaded();

            await orgMasters.openCategories();

            const all = await orgMasters.allCategories();

            expect(all.some(category => category.name === renamed)).toBe(true);

            expect(all.some(category => category.name === name)).toBe(false);

        });

    } finally {

        await orgMasters.retireCategories([name, renamed]);

    }

});
