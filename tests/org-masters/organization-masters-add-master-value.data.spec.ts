import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

test.beforeEach(async ({ signInAs, sidebar, orgMasters }) => {

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

});

for (const master of orgData.masters) {

    test(`Sync-16 | Verify Add Master Value | ${master.tab}`, { tag: '@regression' }, async ({ page, orgMasters }) => {

        test.setTimeout(120000);

        const name = `${orgData.qaPrefix} ${master.singular} ${Date.now()}`;

        try {

            await orgMasters.openMaster(master);

            await test.step('The Add dialog names the master and cannot be sent empty', async () => {

                await orgMasters.openAdd(master);

                await expect(orgMasters.dialogName).toBeEmpty();

                await expect(orgMasters.dialogAdd).toBeDisabled();

            });

            await test.step('The new value is added, the dialog closes and the app confirms it', async () => {

                await orgMasters.dialogName.fill(name);

                await expect(orgMasters.dialogAdd).toBeEnabled();

                await orgMasters.dialogAdd.click();

                await expect(orgMasters.toast(`${master.singular} "${name}" added`)).toBeVisible();

                await expect(orgMasters.dialog).toHaveCount(0);

            });

            await test.step('It is listed as Active and the counts of the list include it', async () => {

                // The list is redrawn a moment after the confirmation
                await expect.poll(async () => (await orgMasters.allRows(master)).find(value => value.name === name), { message: 'the new value is in the list' }).toBeDefined();

                const row = (await orgMasters.allRows(master)).find(value => value.name === name)!;

                expect(row.status).toBe('Active');

                // A value nobody works in yet
                if (row.employees !== null) expect(row.employees).toBe(0);

                await expect.poll(async () => (await orgMasters.allRows(master)).length).toBe(await orgMasters.entriesCount());

            });

            await test.step('It is still there after the page is loaded again', async () => {

                await page.reload();

                await orgMasters.waitForLoaded();

                await orgMasters.openMaster(master);

                expect(await orgMasters.has(name)).toBe(true);

            });

        } finally {

            await orgMasters.discard(master, name);

        }

    });

}
