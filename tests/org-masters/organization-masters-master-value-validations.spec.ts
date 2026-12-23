import { test, expect, admin, orgData } from '../../fixtures/org-masters-fixtures';

test.beforeEach(async ({ signInAs, sidebar, orgMasters }) => {

    await signInAs(admin);

    await sidebar.clickLink(orgData.path);

    await orgMasters.waitForLoaded();

});

for (const master of orgData.masters) {

    // Nothing is created here: every attempt is refused or cancelled
    test(`Sync-16 | Verify Master Value Validations | ${master.tab}`, { tag: '@regression' }, async ({ orgMasters }) => {

        await orgMasters.openMaster(master);

        const before = await orgMasters.allRows(master);

        expect(before.length, 'the list has a value to repeat').toBeGreaterThan(0);

        const existing = before[0].name;

        await test.step('Add stays disabled until the name has a character other than a space', async () => {

            await orgMasters.openAdd(master);

            await expect(orgMasters.dialogAdd).toBeDisabled();

            await orgMasters.dialogName.fill('   ');

            await expect(orgMasters.dialogAdd).toBeDisabled();

            await orgMasters.dialogName.fill('A');

            await expect(orgMasters.dialogAdd).toBeEnabled();

            await orgMasters.dialogName.fill('');

            await expect(orgMasters.dialogAdd).toBeDisabled();

        });

        await test.step('A value that already exists is refused with a message and the dialog stays open', async () => {

            await orgMasters.dialogName.fill(existing);

            await orgMasters.dialogAdd.click();

            // The designation list says "title", the others "name"
            await expect(orgMasters.dialog).toContainText(new RegExp(`A ${master.singular.toLowerCase()} with this (name|title) already exists\\.`));

            await expect(orgMasters.dialog).toHaveCount(1);

        });

        await test.step('Cancel closes the dialog and nothing was added', async () => {

            await orgMasters.dialogCancel.click();

            await expect(orgMasters.dialog).toHaveCount(0);

            const after = await orgMasters.allRows(master);

            // Other people may work on the masters meanwhile: the value that was repeated is the proof, listed once
            expect(after.filter(row => row.name === existing)).toHaveLength(1);

            expect(await orgMasters.entriesCount()).toBe(after.length);

        });

        await test.step('A dialog that is closed after typing does not keep the name', async () => {

            await orgMasters.openAdd(master);

            await orgMasters.dialogName.fill(`${orgData.qaPrefix} never saved`);

            await orgMasters.dialogCancel.click();

            await expect(orgMasters.dialog).toHaveCount(0);

            expect(await orgMasters.has(`${orgData.qaPrefix} never saved`)).toBe(false);

            await orgMasters.openAdd(master);

            await expect(orgMasters.dialogName).toBeEmpty();

            await orgMasters.dialogCancel.click();

        });

    });

}
