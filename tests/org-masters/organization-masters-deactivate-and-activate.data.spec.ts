import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

test.beforeEach(async ({ signInAs, sidebar, orgMasters }) => {

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

});

for (const master of orgData.masters) {

    test(`Sync-16 | Verify Deactivate and Activate Master Value | ${master.tab}`, { tag: '@regression' }, async ({ page, orgMasters }) => {

        test.setTimeout(150000);

        const name = `${orgData.qaPrefix} ${master.singular} ${Date.now()}`;

        const statusOf = async () => (await orgMasters.allRows(master)).find(row => row.name === name)?.status;

        try {

            await orgMasters.openMaster(master);

            await orgMasters.add(master, name);

            await test.step('Cancel on the confirmation leaves the value active', async () => {

                await (await orgMasters.findRow(name)).getByRole('button', { name: 'Deactivate', exact: true }).click();

                await expect(orgMasters.dialog).toContainText(`Deactivate ${master.singular}`);

                await expect(orgMasters.dialog).toContainText(name);

                await orgMasters.dialogCancel.click();

                await expect(orgMasters.dialog).toHaveCount(0);

                expect(await statusOf()).toBe('Active');

            });

            await test.step('Deactivate asks to confirm, then the value is Inactive and offers Activate and Delete', async () => {

                await orgMasters.deactivate(master, name);

                await expect.poll(statusOf).toBe('Inactive');

                const row = await orgMasters.findRow(name);

                await expect(row.getByRole('button', { name: 'Activate', exact: true })).toBeVisible();

                await expect(row.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();

                await expect(row.getByRole('button', { name: 'Deactivate', exact: true })).toHaveCount(0);

            });

            await test.step('The Inactive status is kept when the page is loaded again', async () => {

                await page.reload();

                await orgMasters.waitForLoaded();

                await orgMasters.openMaster(master);

                expect(await statusOf()).toBe('Inactive');

            });

            await test.step('Activate asks to confirm, then the value is Active and can be deactivated again', async () => {

                await orgMasters.activate(master, name);

                await expect.poll(statusOf).toBe('Active');

                await expect((await orgMasters.findRow(name)).getByRole('button', { name: 'Deactivate', exact: true })).toBeVisible();

            });

            await test.step('The count of the list does not change by changing a status', async () => {

                await expect.poll(async () => (await orgMasters.allRows(master)).length).toBe(await orgMasters.entriesCount());

            });

        } finally {

            await orgMasters.discard(master, name);

        }

    });

}
