import { test as base, expect, navigationData } from './navigation-fixtures';
import { ApprovalsPage } from '../pages/Approvalspage';
import { DailyLogPage } from '../pages/Dailylogpage';
import { EodInboxPage } from '../pages/Eodinboxpage';
import { EodDaysPage } from '../pages/Eoddayspage';
import { dateInputFormat } from '../utils/Dateutil';
import approvalsData from '../test-data/approvalsdata.json';

export type SeededEntry = {
    // yyyy-mm-dd and dd-mm-yyyy of the entry date
    isoDate: string;
    displayDate: string;
    // A text that only this entry has, to find its card
    description: string;
};

type ApprovalsFixtures = {
    approvals: ApprovalsPage;
    eodInbox: EodInboxPage;
    eodHistory: EodDaysPage;
    // Submits a new daily log as the Admin account, so every test has an entry of its own to decide
    seedEntry: () => Promise<SeededEntry>;
};

export const test = base.extend<ApprovalsFixtures>({

    approvals: async ({ page }, use) => {
        await use(new ApprovalsPage(page));
    },

    eodInbox: async ({ page }, use) => {
        await use(new EodInboxPage(page));
    },

    eodHistory: async ({ page }, use) => {
        await use(new EodDaysPage(page));
    },

    seedEntry: async ({ page, sidebar, signInAs }, use) => {

        await use(async () => {

            const admin = navigationData.roles.find(role => role.role === approvalsData.seed.submitter)!;

            await signInAs(admin);

            // A day that has no entry yet: the newest one marked Missing in My EOD History
            await sidebar.clickLink('/eod/history');

            const history = new EodDaysPage(page);

            await history.waitForLoaded();
            await history.filterByStatus('Missing');

            await expect.poll(async () => (await history.pageEntries()).every(entry => entry.status === 'Missing')).toBe(true);

            const missing = await history.collectEntries();

            let day: Date | undefined = missing.map(entry => entry.date).sort((first, second) => second.getTime() - first.getTime())[0];

            // Today is not marked Missing while it is still open: when nobody has logged it yet it is a day without an entry too
            if (!day) {

                await history.filterByStatus('All');

                await expect.poll(async () => (await history.pageEntries()).length).toBeGreaterThan(0);

                const everything = await history.collectEntries();

                const now = new Date();
                const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const weekend = today.getDay() === 0 || today.getDay() === 6;

                if (!weekend && !everything.some(entry => entry.date.getTime() === today.getTime())) day = today;

            }

            // Every run uses one such day up and an entry cannot be deleted: when none is left the test cannot run, which is not a failure of the app
            test.skip(!day, `${admin.displayName} has no day left without an entry to submit a daily log for`);

            const isoDate = `${day!.getFullYear()}-${String(day!.getMonth() + 1).padStart(2, '0')}-${String(day!.getDate()).padStart(2, '0')}`;
            const description = `QA approvals ${Date.now()}`;

            await new DailyLogPage(page).submitEntry(isoDate, [{ ...approvalsData.seed.lineItem, description }], approvalsData.seed.nextDayPlan);

            return { isoDate, displayDate: dateInputFormat(day!), description };

        });

    },
});

export { expect, navigationData, approvalsData };
