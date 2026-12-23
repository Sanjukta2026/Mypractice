
import { test, expect, navigationData, eodHistoryData } from '../../fixtures/eod-history-fixtures';
import { addDays, dateInputFormat } from '../../utils/Dateutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-6 | Verify EOD history search, status filter and date range filter', { tag: '@regression' }, async ({ sidebar, eodHistory, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    await sidebar.clickLink('/eod/history');
    await eodHistory.waitForLoaded();

    const total = await eodHistory.entriesCount();

    // Search term and statuses come from the entries of the account, not from fixed values
    // Rows with several tasks show "+N more", so the matching word can be in a task that is not shown
    const allEntries = await eodHistory.collectEntries();
    const logged = allEntries.find(entry => entry.hours > 0 && entry.task !== '' && entry.task !== '-' && !/more/i.test(entry.task));

    expect(logged, 'The account needs at least one logged entry').toBeDefined();

    const searchTerm = logged!.task;

    await test.step('Search shows only matching entries', async () => {

        await eodHistory.search(searchTerm);

        await expect.poll(() => eodHistory.entriesCount()).toBeLessThan(total);

        expect(await eodHistory.entriesCount()).toBeGreaterThan(0);

        for (const entry of await eodHistory.pageEntries()) {

            if (!/more/i.test(entry.task)) {

                expect(entry.text.toLowerCase()).toContain(searchTerm.toLowerCase());

            }

        }

        await eodHistory.search('');

        await expect.poll(() => eodHistory.entriesCount()).toBe(total);

    });

    await test.step('Status filter shows only entries with that status', async () => {

        // Rows of several projects show a status per project, for example "Project: Pending", so only plain statuses are compared
        const plainStatuses = await eodHistory.statusOptions();

        let statusesWithEntries = 0;

        for (const status of await eodHistory.statusOptions()) {

            await eodHistory.filterByStatus(status);

            await expect.poll(async () => {

                const entries = await eodHistory.pageEntries();

                // The filter applies to the status of the whole entry. A row shows either that status ("Approved") or, once its details are loaded,
                // the status of each project ("Nordic Retail Rollout: Rejected"), which can differ: a rejected entry is a draft again. So only a row that
                // shows a plain status is compared, and the rows of other kinds (per project, Holiday) are left out of the comparison
                const comparable = entries.filter(entry => plainStatuses.includes(entry.status));

                // Either there are entries and every plain one has the status, or the empty message is shown
                return entries.length > 0
                    ? comparable.every(entry => entry.status === status)
                    : await eodHistory.emptyMessage.isVisible();
            }, { message: `Status filter ${status}` }).toBe(true);

            if (await eodHistory.rows.count() > 0) {
                statusesWithEntries++;
            }

        }

        expect(statusesWithEntries).toBeGreaterThan(0);

        await eodHistory.filterByStatus('All');

        await expect.poll(() => eodHistory.entriesCount()).toBe(total);

    });

    await test.step('Date range filter shows only entries inside the dates', async () => {

        const today = new Date();
        const from = addDays(today, -14);
        const to = addDays(today, -1);

        await eodHistory.filterByDates(dateInputFormat(from), dateInputFormat(to));

        await expect.poll(async () => {

            const dates = await eodHistory.rowDates();

            return dates.length > 0
                && dates.every(date => date.getTime() >= new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
                    && date.getTime() <= new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime());

        }).toBe(true);

        expect(await eodHistory.entriesCount()).toBeLessThan(total);

        await eodHistory.filterByDates('', '');

        await expect.poll(() => eodHistory.entriesCount()).toBe(total);

    });

    await test.step('No match shows an empty message and Clear filter brings everything back', async () => {

        await eodHistory.search(eodHistoryData.history.noMatchSearch);

        await expect(eodHistory.emptyMessage).toBeVisible();
        await expect(eodHistory.rows).toHaveCount(0);

        await eodHistory.clearFilter.click();

        await expect.poll(() => eodHistory.entriesCount()).toBe(total);

    });

});
