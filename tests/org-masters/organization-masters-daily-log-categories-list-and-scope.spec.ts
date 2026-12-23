import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

const categories = orgData.categories;

test('Sync-16 | Verify Daily Log Categories List and Scope', { tag: '@regression' }, async ({ signInAs, sidebar, orgMasters }) => {

    // The list has several pages and it is read once for every scope
    test.setTimeout(180000);

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

    await orgMasters.openCategories();

    await test.step('The list has its columns and a filter for every scope', async () => {

        expect((await orgMasters.columns()).map(column => column.toLowerCase())).toEqual(categories.columns.map(column => column.toLowerCase()));

        await expect(orgMasters.main.getByRole('button', { name: categories.addButton, exact: true })).toBeVisible();

        for (const scope of categories.scopeFilters) await expect(orgMasters.scopeFilter(scope)).toBeVisible();

    });

    // The footer, the rows and the filter are drawn one after the other: wait until they agree
    const read = async (scope: string) => {

        await orgMasters.filterScope(scope);

        await expect.poll(async () => (await orgMasters.allCategories()).length === (await orgMasters.shown()).total, { message: `${scope}: listed categories match the footer total` }).toBe(true);

        return orgMasters.allCategories();

    };

    const everything = await read('All');

    await test.step('Every category has a known scope, productivity and status, and a name only once per scope', async () => {

        expect(everything.length).toBeGreaterThan(0);

        for (const category of everything) {

            expect(category.name.trim(), 'a category has a name').not.toBe('');

            expect(categories.scopes, `scope of ${category.name}`).toContain(category.scope);

            expect([categories.productive, categories.nonProductive], `productivity of ${category.name}`).toContain(category.productive);

            expect(orgData.statuses, `status of ${category.name}`).toContain(category.status);

        }

        const keys = everything.map(category => `${category.scope}|${category.name.trim().toLowerCase()}`);

        expect(new Set(keys).size).toBe(keys.length);

    });

    await test.step('Each scope filter lists only that scope, and the scopes together make up All', async () => {

        let sum = 0;

        for (const scope of categories.scopes) {

            const rows = await read(scope);

            expect(rows.length, `${scope} has categories`).toBeGreaterThan(0);

            for (const row of rows) expect(row.scope, `${row.name} under the ${scope} filter`).toBe(scope);

            sum += rows.length;

        }

        const all = await read('All');

        // People may add a category while the test runs: the scopes must still cover All as it is now
        expect(all.length).toBeGreaterThanOrEqual(sum);

        expect(new Set(all.map(row => row.scope))).toEqual(new Set(categories.scopes.filter(scope => all.some(row => row.scope === scope))));

    });

    await test.step('A scope shows the same categories as the rows of All with that scope', async () => {

        for (const scope of categories.scopes) {

            const filtered = (await read(scope)).map(row => `${row.name}|${row.productive}|${row.status}`).sort();

            const fromAll = (await read('All')).filter(row => row.scope === scope).map(row => `${row.name}|${row.productive}|${row.status}`).sort();

            expect(filtered).toEqual(fromAll);

        }

    });

});
