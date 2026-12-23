import { test, expect, navigationData } from '../../fixtures/eod-history-fixtures';
import { addDays, dateInputFormat } from '../../utils/Dateutil';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-6 | Verify EOD history search, status and date range filters work together', { tag: '@regression' }, async ({ sidebar, eodHistory, signInAs }) => {

    test.setTimeout(120000);

    await signInAs(employee);

    await sidebar.clickLink('/eod/history');
    await eodHistory.waitForLoaded();

    const total = await eodHistory.entriesCount();

    // The filters are built from one entry of the account, so they always match at least that entry
    const allEntries = await eodHistory.collectEntries();
    const plainStatuses = await eodHistory.statusOptions();

    // A simple row: one task and one plain status (rows of several tasks or projects hide part of what they match)
    const sample = allEntries.find(entry => entry.hours > 0 && entry.task !== '' && entry.task !== '-' && !/more/i.test(entry.task) && plainStatuses.includes(entry.status));

    expect(sample, 'The account needs at least one logged entry').toBeDefined();

    const searchTerm = sample!.task;
    const status = sample!.status;
    const from = addDays(sample!.date, -7);
    // The To date cannot be a future date, so the range ends at the latest today
    const to = new Date(Math.min(addDays(sample!.date, 7).getTime(), new Date().setHours(0, 0, 0, 0)));

    let afterSearch = 0;
    let afterStatus = 0;

    await test.step('Each added filter narrows the entries further', async () => {

        await eodHistory.search(searchTerm);

        await expect.poll(() => eodHistory.entriesCount()).toBeLessThan(total);

        afterSearch = await eodHistory.entriesCount();

        await eodHistory.filterByStatus(status);

        await expect.poll(() => eodHistory.entriesCount()).toBeLessThanOrEqual(afterSearch);

        afterStatus = await eodHistory.entriesCount();

        await eodHistory.filterByDates(dateInputFormat(from), dateInputFormat(to));

        await expect.poll(() => eodHistory.entriesCount()).toBeGreaterThan(0);

        expect(await eodHistory.entriesCount()).toBeLessThanOrEqual(afterStatus);

    });

    await test.step('Every entry shown matches all three filters', async () => {

        const entries = await eodHistory.collectEntries();

        expect(entries.length).toBe(await eodHistory.entriesCount());

        const fromTime = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
        const toTime = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();

        for (const entry of entries) {

            // A row of several tasks shows one of them: it can match through a task that is not shown. Such a row cannot be judged from the list
            // (it says "+1 more", or its logged hours are more than a day's hours), so only the other rows have to show the search term
            const hoursText = entry.text.match(/([\d.]+) \/ ([\d.]+)h/);
            const severalTasks = /more/i.test(entry.task) || (hoursText !== null && Number(hoursText[1]) > Number(hoursText[2]));

            if (!severalTasks) {

                expect(entry.text.toLowerCase()).toContain(searchTerm.toLowerCase());

            }

            if (plainStatuses.includes(entry.status)) {

                expect(entry.status).toBe(status);

            }

            expect(entry.date.getTime()).toBeGreaterThanOrEqual(fromTime);
            expect(entry.date.getTime()).toBeLessThanOrEqual(toTime);

        }

    });

    await test.step('Removing the filters one by one widens the entries back to all', async () => {

        await eodHistory.filterByDates('', '');

        await expect.poll(() => eodHistory.entriesCount()).toBeGreaterThanOrEqual(afterStatus);

        await eodHistory.filterByStatus('All');

        await expect.poll(() => eodHistory.entriesCount()).toBe(afterSearch);

        await eodHistory.search('');

        await expect.poll(() => eodHistory.entriesCount()).toBe(total);

    });

});
