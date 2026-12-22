import { test as base, expect, navigationData } from './navigation-fixtures';
import { AuditLogPage } from '../pages/Auditlogpage';
import { UserManagementPage } from '../pages/Usermanagementpage';
import auditData from '../test-data/auditdata.json';

type AuditFixtures = {
    auditLog: AuditLogPage;
    userManagement: UserManagementPage;
};

export const test = base.extend<AuditFixtures>({

    auditLog: async ({ page }, use) => {
        await use(new AuditLogPage(page));
    },

    userManagement: async ({ page }, use) => {
        await use(new UserManagementPage(page));
    },
});

export const admin = navigationData.roles.find(role => role.role === 'Admin')!;

export { expect, navigationData, auditData };
