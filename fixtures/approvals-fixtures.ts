import { test as base, expect, navigationData } from './navigation-fixtures';
import { ApprovalsPage } from '../pages/Approvalspage';
import { EodInboxPage } from '../pages/Eodinboxpage';
import { EodDaysPage } from '../pages/Eoddayspage';
import approvalsData from '../test-data/approvalsdata.json';

type ApprovalsFixtures = {
    approvals: ApprovalsPage;
    eodInbox: EodInboxPage;
    eodHistory: EodDaysPage;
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
});

export { expect, navigationData, approvalsData };
