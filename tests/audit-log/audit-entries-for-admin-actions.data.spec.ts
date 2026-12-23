import { test, expect, admin, auditData, navigationData } from '../../fixtures/audit-fixtures';

// The actor of the logs is the account that signs in: its name is not repeated in the test data
const adminActor = admin.displayName;

// Any other active user can be the reporting manager of the new user
const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

const data = auditData.newUser;

// The user list only allows letters in a name and writes it with a capital letter: the time becomes letters, so every run has its own user
const letters = (digits: string) => [...digits].map((digit, index) => (index === 0 ? 'ABCDEFGHIJ' : 'abcdefghij')[Number(digit)]).join('');

test('Sync-18 | Verify audit entries are created for Admin actions', { tag: '@regression' }, async ({ page, sidebar, auditLog, userManagement, signInAs }) => {

    test.setTimeout(240000);

    const stamp = String(Date.now()).slice(-6);
    const name = `${data.namePrefix} ${letters(stamp)}`;
    const renamed = `${name} Edited`;
    const email = `${data.emailName}+${stamp}@${data.domain}`;

    await signInAs(admin);

    await sidebar.clickLink(auditData.path);
    await auditLog.waitForLoaded();

    const before = await auditLog.stats();

    // The audit entries of the Admin for the users
    const adminLogs = async () => {

        await sidebar.clickLink(auditData.path);

        // The page shows the logs it fetched when it was opened before: a reload brings the new ones
        await page.reload();
        await auditLog.waitForLoaded();
        await auditLog.filter({ entity: 'User', actor: adminActor });

        return auditLog.entries();

    };

    const openUsers = async () => {

        await sidebar.clickLink('/admin/users');
        await userManagement.waitForLoaded();

    };

    let userId = '';
    let currentName = name;

    try {

        await test.step('Creating a user adds a Create entry', async () => {

            await openUsers();

            await userManagement.createUser({ name, email, employeeId: `99${stamp}`, manager: superAdmin.displayName });

            await userManagement.findUser(name);

            await expect(userManagement.actionsButton(name)).toBeVisible();

            const [created] = (await adminLogs()).filter(row => row.details === `${auditData.lifecycle[0].details}${name}`);

            expect(created, 'The Create entry of the new user').toBeDefined();

            expect(created.action).toBe('Create');
            expect(created.entity).toBe('User');
            expect(created.actor).toBe(adminActor);
            expect(created.actorRole).toBe(auditData.adminRole);
            expect(created.entityId).toMatch(/^\d+$/);

            // The entry is written when the action is done
            expect(Math.abs(Date.now() - created.timestamp.getTime())).toBeLessThan(15 * 60 * 1000);

            userId = created.entityId;

        });

        await test.step('Editing, deactivating, activating and resetting the password of the user', async () => {

            await openUsers();
            await userManagement.findUser(name);

            await userManagement.rename(name, renamed);
            currentName = renamed;

            await userManagement.findUser(renamed);
            await expect(userManagement.actionsButton(renamed)).toBeVisible();

            await userManagement.deactivate(renamed);
            await userManagement.activate(renamed);
            await userManagement.resetPassword(renamed);

        });

        await test.step('Deleting the user adds a Delete entry', async () => {

            await userManagement.deleteUser(renamed, email);

            currentName = '';

            await userManagement.findUser(renamed);

            await expect(userManagement.actionsButton(renamed)).toHaveCount(0);

        });

        await test.step('The log has one entry for each action, newest first, with the Admin as the actor', async () => {

            const rows = (await adminLogs()).filter(row => row.entityId === userId);

            // Newest first: Delete, Password Reset, Activate, Deactivate, Update, Create
            expect(rows.map(row => row.action)).toEqual([...auditData.lifecycle].reverse().map(item => item.action));

            for (const row of rows) {

                const expected = auditData.lifecycle.find(item => item.action === row.action)!;

                expect(row.entity, row.action).toBe('User');
                expect(row.actor, row.action).toBe(adminActor);
                expect(row.actorRole, row.action).toBe(auditData.adminRole);

                // The details name the user (the Update may carry the old or the new name)
                expect(row.details.startsWith(expected.details), `${row.action}: ${row.details}`).toBe(true);
                expect([name, renamed].some(candidate => row.details.endsWith(candidate)), `${row.action}: ${row.details}`).toBe(true);

                expect(Math.abs(Date.now() - row.timestamp.getTime()), row.action).toBeLessThan(15 * 60 * 1000);

            }

            const times = rows.map(row => row.timestamp.getTime());

            expect(times).toEqual([...times].sort((first, second) => second - first));

        });

        await test.step('The stat cards count the new entries and the filters find them', async () => {

            await auditLog.clear();

            const after = await auditLog.stats();

            // Other tests or people may add logs too: every card grew by at least our entry
            expect(after.total).toBeGreaterThanOrEqual(before.total + 6);
            expect(after.create).toBeGreaterThanOrEqual(before.create + 1);
            expect(after.update).toBeGreaterThanOrEqual(before.update + 1);
            expect(after.deactivate).toBeGreaterThanOrEqual(before.deactivate + 1);
            expect(after.activate).toBeGreaterThanOrEqual(before.activate + 1);
            expect(after.delete).toBeGreaterThanOrEqual(before.delete + 1);

            // The password reset is counted in Other
            expect(after.other).toBeGreaterThanOrEqual(before.other + 1);

            for (const item of auditData.lifecycle) {

                await auditLog.filter({ action: item.action, actor: adminActor });

                const found = (await auditLog.entries()).filter(row => row.entityId === userId);

                expect(found, `${item.action} filter finds the entry of the new user`).toHaveLength(1);

            }

            await auditLog.clear();

        });

    } finally {

        // Whatever failed above, the test user must not stay in the system
        if (currentName) {

            await openUsers().catch(() => { });
            await userManagement.findUser(currentName).catch(() => { });

            if (await userManagement.actionsButton(currentName).count().catch(() => 0)) {
                await userManagement.deleteUser(currentName, email).catch(() => { });
            }

        }

    }

});
