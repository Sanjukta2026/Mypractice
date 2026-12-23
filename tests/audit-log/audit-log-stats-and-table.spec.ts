import { test, expect, admin, navigationData, auditData } from '../../fixtures/audit-fixtures';

test('Sync-18 | Verify Audit Log stats and table', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, auditLog, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(admin);

    await test.step('Audit Log opens from the Admin menu', async () => {

        await sidebar.clickLink(auditData.path);

        await expect(page).toHaveURL(new RegExp(`${auditData.path}$`));

        await auditLog.waitForLoaded();

        await expect(auditLog.main).toContainText(auditData.subtitle);

    });

    await test.step('Stat cards add up to the total and the total is the number of logs in the table', async () => {

        const text = await auditLog.text();

        for (const label of auditData.statLabels) expect(text, label).toContain(label);

        const stats = await auditLog.stats();

        expect(stats.total).toBeGreaterThan(0);
        expect(stats.total).toBe(await auditLog.total());

        // Create, Update, Delete, Activate and Deactivate are counted on their own, every other action is Other
        expect(stats.create + stats.update + stats.delete + stats.activate + stats.deactivate + stats.other).toBe(stats.total);

    });

    await test.step('Each card counts the entries of its action', async () => {

        const before = await auditLog.stats();

        for (const action of ['Create', 'Update', 'Delete', 'Activate', 'Deactivate'] as const) {

            await auditLog.filter({ action });

            // The cards and the table are drawn again after the filter: they are read until they agree
            await expect.poll(async () => {

                const current = await auditLog.stats();

                return current.total === current[action.toLowerCase() as 'create'] && await auditLog.total() === current.total;

            }, { message: `${action}: the cards and the table agree` }).toBe(true);

            const stats = await auditLog.stats();
            const card = stats[action.toLowerCase() as 'create'];

            // Filtering by an action leaves that card as the only one with a number
            expect(stats.total, `${action} total`).toBe(card);
            expect(await auditLog.total(), `${action} logs in the table`).toBe(card);
            expect(card, `${action} card is the same as before filtering`).toBeGreaterThanOrEqual(before[action.toLowerCase() as 'create']);

            expect(stats.other, `${action}: no Other entries`).toBe(0);

        }

        // Password Reset is one of the actions counted in Other
        await auditLog.filter({ action: 'Password Reset' });

        expect((await auditLog.stats()).other).toBe(await auditLog.total());
        expect(await auditLog.total()).toBeLessThanOrEqual(before.other);

        await auditLog.clear();

    });

    await test.step('Table has the columns and a complete row for every log of the page', async () => {

        expect(await auditLog.columns()).toEqual(auditData.columns);

        const total = await auditLog.total();
        const rows = await auditLog.entries();

        expect(rows).toHaveLength(Math.min(auditData.pageSize, total));

        for (const row of rows) {

            const label = `${row.timestampText} ${row.action}`;

            expect(row.timestampText, `Timestamp of ${label}`).toMatch(/^\d{2}-\d{2}-\d{4}, \d{1,2}:\d{2} (AM|PM)$/);
            expect(row.actor, `Actor of ${label}`).toMatch(/\S/);
            // Logs written by the system itself have no person, so no role
            if (/^system$/i.test(row.actor) && !row.actorRole) {

                test.info().annotations.push({ type: 'system log', description: `${label} was written by the system` });

            } else {

                expect(auditData.roleNames, `Role of ${row.actor}`).toContain(row.actorRole);

            }
            expect(row.action, `Action of ${label}`).toMatch(/\S/);
            expect(row.entity, `Entity of ${label}`).toMatch(/\S/);
            expect(row.entityId, `Entity id of ${label}`).toMatch(/^\d+$/);
            expect(row.details, `Details of ${label}`).toMatch(/\S/);

        }

    });

    await test.step('Newest logs are first and the Timestamp header reverses the order', async () => {

        const newestFirst = (await auditLog.entries()).map(row => row.timestamp.getTime());

        expect(newestFirst).toEqual([...newestFirst].sort((first, second) => second - first));

        await auditLog.timestampHeader.click();
        await auditLog.settle();

        // The list is drawn again after the click: it is read until it is in the new order
        let oldestFirst: number[] = [];

        await expect.poll(async () => {

            oldestFirst = (await auditLog.entries()).map(row => row.timestamp.getTime());

            return JSON.stringify(oldestFirst) === JSON.stringify([...oldestFirst].sort((first, second) => first - second));

        }, { message: 'Logs are oldest first' }).toBe(true);

        // The oldest log is not newer than the newest one
        expect(oldestFirst[0]).toBeLessThan(newestFirst[0]);

        await auditLog.timestampHeader.click();
        await auditLog.settle();

        expect((await auditLog.entries()).map(row => row.timestamp.getTime())).toEqual(newestFirst);

    });

    await test.step('Pages follow each other and the table shows every log of a filter', async () => {

        const total = await auditLog.total();

        expect(await auditLog.shown()).toEqual({ from: 1, to: auditData.pageSize });
        await expect(auditLog.previousPage).toBeDisabled();

        const first = (await auditLog.entries()).map(row => row.details + row.timestampText);

        await auditLog.nextPage.click();

        await expect.poll(async () => (await auditLog.shown()).from).toBe(auditData.pageSize + 1);

        expect(await auditLog.shown()).toEqual({ from: auditData.pageSize + 1, to: Math.min(2 * auditData.pageSize, total) });
        expect((await auditLog.entries()).map(row => row.details + row.timestampText)).not.toEqual(first);

        await auditLog.previousPage.click();

        await expect.poll(async () => (await auditLog.shown()).from).toBe(1);

        // Every page of the Create logs: the rows add up to the total and the last page is the rest
        await auditLog.filter({ action: 'Create' });

        const create = await auditLog.total();
        const pages: number[] = [];

        for (let guard = 0; guard < 50; guard++) {

            pages.push((await auditLog.entries()).length);

            if (!await auditLog.nextPage.isEnabled()) break;

            const before = (await auditLog.shown()).from;

            await auditLog.nextPage.click();

            await expect.poll(async () => (await auditLog.shown()).from).toBeGreaterThan(before);

        }

        expect(pages.reduce((sum, count) => sum + count, 0)).toBe(create);
        expect(pages.slice(0, -1).every(count => count === auditData.pageSize)).toBe(true);
        expect(pages[pages.length - 1]).toBe(create - auditData.pageSize * (pages.length - 1));

        await auditLog.clear();

    });

    await test.step('The Audit Log can only be read: nothing on the page changes a log', async () => {

        const buttons = (await auditLog.main.getByRole('button').evaluateAll(items =>
            items.map(item => (item.getAttribute('aria-label') || (item as HTMLElement).innerText || '').trim())
        )).filter(Boolean);

        expect(buttons.filter(name => /^(add|new|create|edit|delete|remove|save|update)\b/i.test(name))).toEqual([]);

    });

    await test.step('Only the Admin has the Audit Log', async () => {

        for (const roleName of auditData.noAccessRoles) {

            await signInAs(navigationData.roles.find(role => role.role === roleName)!);

            expect(await sidebar.getLinkPaths(), `${roleName} menu`).not.toContain(auditData.path);

            await page.goto(auditData.path);

            await expect(page, `${roleName} opening the address`).not.toHaveURL(new RegExp(`${auditData.path}$`));

        }

    });

});
