import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

test.beforeEach(async ({ signInAs, sidebar, orgMasters }) => {

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

});

for (const master of orgData.masters) {

    test(`Sync-16 | Verify Delete Master Value | ${master.tab}`, { tag: '@regression' }, async ({ page, orgMasters }) => {

        test.setTimeout(150000);

        const name = `${orgData.qaPrefix} ${master.singular} ${Date.now()}`;

        try {

            await orgMasters.openMaster(master);

            await orgMasters.add(master, name);

            await test.step('Delete warns that it is permanent and needs the exact name before it can be confirmed', async () => {

                await orgMasters.openDelete(name);

                await expect(orgMasters.dialog).toContainText(name);

                await expect(orgMasters.deleteConfirmButton).toBeDisabled();

                await orgMasters.dialog.getByRole('textbox').fill(name.slice(0, -1));

                await expect(orgMasters.deleteConfirmButton, 'a part of the name is not enough').toBeDisabled();

                await orgMasters.dialog.getByRole('textbox').fill(name);

                await expect(orgMasters.deleteConfirmButton).toBeEnabled();

            });

            await test.step('Cancel keeps the value', async () => {

                await orgMasters.dialogCancel.click();

                await expect(orgMasters.dialog).toHaveCount(0);

                expect(await orgMasters.has(name)).toBe(true);

            });

            await test.step('Confirming deletes the value for good', async () => {

                await orgMasters.remove(master, name);

                await expect.poll(async () => (await orgMasters.allRows(master)).some(row => row.name === name)).toBe(false);

                await expect.poll(async () => (await orgMasters.allRows(master)).length).toBe(await orgMasters.entriesCount());

                await page.reload();

                await orgMasters.waitForLoaded();

                await orgMasters.openMaster(master);

                expect(await orgMasters.has(name)).toBe(false);

            });

        } finally {

            await orgMasters.discard(master, name);

        }

    });

}
