import { test, expect, admin, auditData } from '../../fixtures/audit-fixtures';

// The actor of the logs is the account that signs in: its name is not repeated in the test data
const adminActor = admin.displayName;
import type { AuditLogPage } from '../../pages/Auditlogpage';

const DAY = 24 * 60 * 60 * 1000;

// The newest and the oldest log of the current result
async function newestAndOldest(auditLog: AuditLogPage) {

    const page = (await auditLog.entries()).map(row => row.timestamp.getTime());

    // The table starts with the newest logs unless it was sorted the other way
    const newestFirst = page.length < 2 || page[0] >= page[page.length - 1];

    const first = page[0];

    await auditLog.timestampHeader.click();
    await auditLog.settle();

    const other = (await auditLog.entries())[0].timestamp.getTime();

    // Leave the table as it was
    await auditLog.timestampHeader.click();
    await auditLog.settle();

    return { newest: newestFirst ? first : other, oldest: newestFirst ? other : first };

}

test('Sync-18 | Verify Audit Log filters', { tag: '@sanity' }, async ({ sidebar, auditLog, signInAs }) => {

    test.setTimeout(400000);

    await signInAs(admin);

    await sidebar.clickLink(auditData.path);
    await auditLog.waitForLoaded();

    const all = await auditLog.total();

    await test.step('Filters offer the entity types, actions and date ranges', async () => {

        expect(await auditLog.entityFilter.locator('option').allInnerTexts()).toEqual(['All Entities', ...auditData.entities.map(entity => entity.label)]);
        expect(await auditLog.actionFilter.locator('option').allInnerTexts()).toEqual(['All Actions', ...auditData.actions]);
        expect(await auditLog.rangeFilter.locator('option').allInnerTexts()).toEqual(auditData.ranges);

        await expect(auditLog.actorFilter).toBeVisible();
        await expect(auditLog.applyButton).toBeVisible();
        await expect(auditLog.clearButton).toBeVisible();

        // The custom range dates only show for the custom range
        await expect(auditLog.dates).toHaveCount(0);

        await auditLog.rangeFilter.selectOption({ label: 'Custom range' });

        await expect(auditLog.dates).toHaveCount(2);

        await auditLog.rangeFilter.selectOption({ label: 'All time' });

        await expect(auditLog.dates).toHaveCount(0);

    });

    await test.step('A filter works once Apply Filters is pressed', async () => {

        await auditLog.entityFilter.selectOption({ label: 'Business Rule' });
        await auditLog.settle();

        expect(await auditLog.total(), 'Nothing changes before Apply Filters').toBe(all);

        await auditLog.applyButton.click();
        await auditLog.settle();

        expect(await auditLog.total()).toBeLessThan(all);

        await auditLog.clear();

    });

    await test.step('Entity Type shows only the logs of that entity', async () => {

        for (const entity of auditData.entities) {

            await auditLog.filter({ entity: entity.label });

            // The table and the cards are drawn again after the filter: they are read when they hold fewer logs than all of them and agree
            await expect.poll(async () => {

                const current = await auditLog.total();

                return current > 0 && current < all && (await auditLog.stats()).total === current;

            }, { message: `${entity.label}: the filter is applied` }).toBe(true);

            const total = await auditLog.total();
            const stats = await auditLog.stats();

            expect(total, `${entity.label} logs`).toBeGreaterThan(0);
            expect(total).toBeLessThan(all);
            expect(stats.total, `${entity.label} cards`).toBe(total);

            const rows = await auditLog.entries();

            for (const row of rows) expect(row.entity.toLowerCase(), `${row.details}`).toBe(entity.shown.toLowerCase());

            await auditLog.clear();

        }

    });

    await test.step('Action shows only the logs of that action, or says nothing matches', async () => {

        for (const action of auditData.actions) {

            await auditLog.filter({ action });

            const total = await auditLog.total();

            if (total === 0) {

                await expect(auditLog.emptyMessage, `${action} has no logs`).toBeVisible();
                expect(await auditLog.entries()).toHaveLength(0);
                expect((await auditLog.stats()).total).toBe(0);

            } else {

                // The list is drawn again after the filter is chosen: it is read until it holds only that action
                let rows = await auditLog.entries();

                await expect.poll(async () => {

                    rows = await auditLog.entries();

                    return rows.length > 0 && rows.every(row => row.action.toLowerCase() === action.toLowerCase());

                }, { message: `Only ${action} logs are shown` }).toBe(true);

                expect((await auditLog.stats()).total, `${action} cards`).toBe(total);

            }

            await auditLog.clear();

        }

    });

    await test.step('Actor Name finds the logs of a person, whatever the case, and says nothing matches for a stranger', async () => {

        await auditLog.filter({ actor: adminActor.toUpperCase() });

        const adminLogs = await auditLog.total();

        expect(adminLogs).toBeGreaterThan(0);

        for (const row of await auditLog.entries()) expect(row.actor).toBe(adminActor);

        // A part of the name is enough
        await auditLog.filter({ actor: adminActor.slice(0, 4).toLowerCase() });

        expect(await auditLog.total()).toBeGreaterThanOrEqual(adminLogs);

        for (const row of await auditLog.entries()) expect(row.actor.toLowerCase()).toContain(adminActor.slice(0, 4).toLowerCase());

        await auditLog.filter({ actor: 'zzzzqq' });

        await expect(auditLog.emptyMessage).toBeVisible();
        expect(await auditLog.total()).toBe(0);
        expect(await auditLog.stats()).toEqual({ total: 0, create: 0, update: 0, delete: 0, activate: 0, deactivate: 0, other: 0 });

        await auditLog.clear();

    });

    await test.step('Date Range keeps the logs of the last 7, 30 and 90 days', async () => {

        const totals: number[] = [];

        for (const [range, days] of [['Last 7 days', 7], ['Last 30 days', 30], ['Last 90 days', 90]] as const) {

            await auditLog.filter({ range });

            totals.push(await auditLog.total());

            const { newest, oldest } = await newestAndOldest(auditLog);

            // The cut-off is the start of the day, the day count may include today
            expect(oldest, `Oldest log of ${range}`).toBeGreaterThanOrEqual(Date.now() - (days + 1) * DAY);
            expect(newest, `Newest log of ${range}`).toBeLessThanOrEqual(Date.now() + 60 * 1000);

            await auditLog.clear();

        }

        // A longer range holds the shorter one
        expect(totals[0]).toBeLessThanOrEqual(totals[1]);
        expect(totals[1]).toBeLessThanOrEqual(totals[2]);
        expect(totals[2]).toBeLessThanOrEqual(await auditLog.total());

    });

    await test.step('Custom range keeps the logs between the From and To dates', async () => {

        const today = new Date();
        const first = new Date(today.getFullYear(), today.getMonth(), 1).getTime();

        await auditLog.rangeFilter.selectOption({ label: 'Custom range' });
        await auditLog.pickDate(0, 1);
        await auditLog.pickDate(1, today.getDate());

        await expect(auditLog.dates.first()).toHaveValue(/^01-\d{2}-\d{4}$/);
        await expect(auditLog.dates.nth(1)).toHaveValue(new RegExp(`^${String(today.getDate()).padStart(2, '0')}-`));

        await auditLog.applyButton.click();
        await auditLog.settle();

        const total = await auditLog.total();

        expect(total, 'The month so far').toBeLessThanOrEqual(all);

        if (total > 0) {

            const { newest, oldest } = await newestAndOldest(auditLog);

            expect(oldest).toBeGreaterThanOrEqual(first);
            expect(newest).toBeLessThan(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime());

        }

        await auditLog.clear();

    });

    await test.step('Filters work together and each one narrows the result', async () => {

        await auditLog.filter({ entity: 'User' });
        const user = await auditLog.total();

        await auditLog.filter({ action: 'Create' });
        const userCreate = await auditLog.total();

        await auditLog.filter({ actor: adminActor });
        const userCreateAdmin = await auditLog.total();

        expect(userCreateAdmin).toBeGreaterThan(0);
        expect(userCreateAdmin).toBeLessThanOrEqual(userCreate);
        expect(userCreate).toBeLessThanOrEqual(user);

        for (const row of await auditLog.entries()) {

            expect(row.entity).toBe('User');
            expect(row.action).toBe('Create');
            expect(row.actor).toBe(adminActor);

        }

        // The filter stays when the next page is opened
        if (userCreateAdmin > auditData.pageSize) {

            await auditLog.nextPage.click();

            await expect.poll(async () => (await auditLog.shown()).from).toBe(auditData.pageSize + 1);

            for (const row of await auditLog.entries()) expect(row.action).toBe('Create');

        }

        await auditLog.clear();

    });

    await test.step('Clear Filters resets every filter and shows all logs again', async () => {

        await auditLog.rangeFilter.selectOption({ label: 'Custom range' });
        await auditLog.filter({ entity: 'EOD Entry', action: 'Update', actor: 'zzzzqq' });

        expect(await auditLog.total()).toBe(0);

        await auditLog.clear();

        expect(await auditLog.filterValues()).toEqual({ entity: 'All Entities', action: 'All Actions', actor: '', range: 'All time' });
        await expect(auditLog.dates).toHaveCount(0);

        // New logs may have arrived while the test was running
        expect(await auditLog.total()).toBeGreaterThanOrEqual(all);

    });

});
