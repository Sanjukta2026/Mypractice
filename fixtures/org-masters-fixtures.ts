import { test as base, expect, navigationData } from './navigation-fixtures';
import { OrgMastersPage } from '../pages/Orgmasterspage';
import { EndOfDayReportPage } from '../pages/Endofdayreportpage';
import { EodDaysPage } from '../pages/Eoddayspage';
import { UserManagementPage } from '../pages/Usermanagementpage';
import orgData from '../test-data/orgmastersdata.json';

type OrgMastersFixtures = {
    orgMasters: OrgMastersPage;
    eodReport: EndOfDayReportPage;
    eodHistory: EodDaysPage;
    userManagement: UserManagementPage;
};

export const test = base.extend<OrgMastersFixtures>({

    orgMasters: async ({ page }, use) => {
        await use(new OrgMastersPage(page));
    },

    eodReport: async ({ page }, use) => {
        await use(new EndOfDayReportPage(page));
    },

    eodHistory: async ({ page }, use) => {
        await use(new EodDaysPage(page));
    },

    userManagement: async ({ page }, use) => {
        await use(new UserManagementPage(page));
    },
});

// Only the Admin can change the masters
export const admin = navigationData.roles.find(role => role.role === 'Admin')!;
export const employee = navigationData.roles.find(role => role.role === 'Employee')!;

export { expect, navigationData, orgData };
