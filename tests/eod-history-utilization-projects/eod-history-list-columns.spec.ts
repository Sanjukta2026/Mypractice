
import { test, expect, navigationData, eodHistoryData } from '../../fixtures/eod-history-fixtures';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-6 | Verify EOD history list and columns', { tag: '@regression' }, async ({ page, sidebar, eodHistory, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    await sidebar.clickLink('/eod/history');
    await eodHistory.waitForLoaded();

    await test.step('Page title and columns are shown', async () => {

        await expect(eodHistory.heading).toHaveText('My EOD History');
        await expect(eodHistory.main).toContainText('newest first', { ignoreCase: true });

        for (const column of eodHistoryData.history.columns) {

            await expect(eodHistory.main).toContainText(column, { ignoreCase: true });

        }

    });

    await test.step('Entries count matches the pages and the rows shown', async () => {

        const entries = await eodHistory.entriesCount();
        const pagination = await eodHistory.getPagination();

        expect(entries).toBeGreaterThan(0);
        expect(pagination.total).toBe(entries);
        expect(pagination.from).toBe(1);

        // The first page shows its rows and, when there are more entries, a next page
        await expect(eodHistory.rows).toHaveCount(pagination.to);
        expect(pagination.to).toBeLessThanOrEqual(entries);

        if (entries > pagination.to) {

            await expect(eodHistory.nextPage).toBeEnabled();

        }

    });

    await test.step('Entries are listed newest first', async () => {

        const dates = await eodHistory.rowDates();

        for (let index = 1; index < dates.length; index++) {

            expect(dates[index - 1].getTime()).toBeGreaterThanOrEqual(dates[index].getTime());

        }

    });

    await test.step('Opening an entry shows the EOD report of that date', async () => {

        // Any entry with logged hours, whatever its status
        const entries = await eodHistory.pageEntries();
        const index = entries.findIndex(entry => entry.hours > 0);

        expect(index, 'The first page needs an entry with logged hours').toBeGreaterThanOrEqual(0);

        const entryRow = eodHistory.rows.nth(index);

        const [day, month, year] = (await entryRow.innerText()).trim().slice(0, 10).split('-');

        await entryRow.click();

        await expect(page).toHaveURL(new RegExp(`/eod/submit\\?date=${year}-${month}-${day}$`));
        await expect(page.locator('main h1').first()).toHaveText('End-of-Day Report');

    });

});
