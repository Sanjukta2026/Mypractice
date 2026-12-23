import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

test.beforeEach(async ({ signInAs, sidebar, orgMasters }) => {

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

});

test('Sync-16 | Verify Organization Masters Tabs and Lists', { tag: ['@sanity', '@regression'] }, async ({ page, orgMasters }) => {

    await test.step('The page has its title, description and every tab of the masters', async () => {

        await expect(page).toHaveURL(new RegExp(`${orgData.path}$`));

        await expect(orgMasters.heading).toHaveText(orgData.heading);

        await expect(orgMasters.main).toContainText(orgData.subtitle);

        await expect(orgMasters.tablist.getByRole('tab')).toHaveText(orgData.tabs);

        await expect(orgMasters.tab(orgData.tabs[0])).toHaveAttribute('aria-selected', 'true');

    });

    for (const master of orgData.masters) {

        await test.step(`${master.tab}: columns, count and every value of the list agree`, async () => {

            await orgMasters.openMaster(master);

            await expect(orgMasters.addButton(master)).toBeVisible();

            expect((await orgMasters.columns()).map(column => column.toLowerCase())).toEqual(master.columns.map(column => column.toLowerCase()));

            // The header count, the footer and the rows are drawn separately: they have to end up telling the same
            await expect.poll(async () => {
                const rows = await orgMasters.allRows(master);
                return (await orgMasters.entriesCount()) === rows.length && (await orgMasters.shown()).total === rows.length;
            }, { message: `${master.tab}: header count, footer total and listed values agree` }).toBe(true);

            const rows = await orgMasters.allRows(master);

            expect(rows.length, 'at least one value is listed').toBeGreaterThan(0);

            const names = rows.map(row => row.name.trim().toLowerCase());

            expect(new Set(names).size, 'a value is listed once').toBe(names.length);

            for (const row of rows) {

                expect(row.name.trim(), 'a value has a name').not.toBe('');

                expect(orgData.statuses, `status of ${row.name}`).toContain(row.status);

                if (master.columns.includes('EMPLOYEES')) expect(row.employees, `employees of ${row.name}`).toBeGreaterThanOrEqual(0);

            }

        });

        await test.step(`${master.tab}: the page range of the footer matches the rows shown and Previous/Next agree with it`, async () => {

            await orgMasters.firstPage();

            const shown = await orgMasters.shown();

            expect(shown.from).toBe(1);

            expect(shown.to - shown.from + 1).toBe((await orgMasters.pageRows(master)).length);

            await expect(orgMasters.previousPage).toBeDisabled();

            if (shown.to < shown.total) await expect(orgMasters.nextPage).toBeEnabled();
            else await expect(orgMasters.nextPage).toBeDisabled();

            // Every row of an active value can be deactivated, an inactive one can be activated
            for (const row of await orgMasters.pageRows(master)) {

                const buttons = (await orgMasters.rows.filter({ has: page.getByRole('cell', { name: row.name, exact: true }) }).first().getByRole('button').evaluateAll(list => list.map(button => button.getAttribute('aria-label') || button.textContent || '')));

                expect(buttons.join(' '), `actions of ${row.name}`).toContain(row.status === 'Active' ? 'Deactivate' : 'Activate');

            }

        });

    }

    await test.step('Daily Log Categories tab opens its own list', async () => {

        await orgMasters.openCategories();

        await expect(orgMasters.main.getByRole('button', { name: orgData.categories.addButton, exact: true })).toBeVisible();

        for (const scope of orgData.categories.scopeFilters) await expect(orgMasters.scopeFilter(scope)).toBeVisible();

    });

});
