
import { test as base, expect, navigationData } from './navigation-fixtures';
import { EodHistoryPage } from '../pages/Eodhistorypage';
import { MyUtilizationPage } from '../pages/Myutilizationpage';
import { MyProjectsPage } from '../pages/Myprojectspage';
import eodHistoryData from '../test-data/eodhistorydata.json';

type EodHistoryFixtures = {
    eodHistory: EodHistoryPage;
    myUtilization: MyUtilizationPage;
    myProjects: MyProjectsPage;
};

export const test = base.extend<EodHistoryFixtures>({

    eodHistory: async ({ page }, use) => {
        await use(new EodHistoryPage(page));
    },

    myUtilization: async ({ page }, use) => {
        await use(new MyUtilizationPage(page));
    },

    myProjects: async ({ page }, use) => {
        await use(new MyProjectsPage(page));
    },
});

export { expect, navigationData, eodHistoryData };
