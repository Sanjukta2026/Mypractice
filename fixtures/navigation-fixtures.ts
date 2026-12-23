
import { gotoWithRetry } from '../utils/Pageutil';
import { test as base, expect } from './test-fixtures';
import { SidebarPage } from '../pages/Sidebarpage';
import { TopBarPage } from '../pages/Topbarpage';
import navigationData from '../test-data/navigationdata.json';

export type RoleData = (typeof navigationData.roles)[number];

type NavigationFixtures = {
    sidebar: SidebarPage;
    topBar: TopBarPage;
    signInAs: (role: RoleData) => Promise<void>;
};

export const test = base.extend<NavigationFixtures>({

    sidebar: async ({ page }, use) => {
        await use(new SidebarPage(page));
    },

    topBar: async ({ page }, use) => {
        await use(new TopBarPage(page));
    },

    // Signs out any previous user (through the app's own Sign out), then signs in as the given role
    signInAs: async ({ page, loginPage, topBar }, use) => {

        await use(async (role: RoleData) => {

            const password = process.env.LOGIN_PASSWORD;

            if (!password) {
                throw new Error('LOGIN_PASSWORD is missing in config/qa.env');
            }

            const signInButton = page.getByRole('button', { name: 'Sign in' });

            await gotoWithRetry(page, '/login');

            // Either the login form shows (nobody logged in) or the app opens (someone is logged in)
            await signInButton.or(topBar.accountButton).first().waitFor();

            if (await topBar.accountButton.isVisible()) {
                await topBar.signOut();
                await expect(signInButton).toBeVisible();
            }

            await loginPage.login(role.username, password);

            await expect(page).toHaveURL(new RegExp(`${role.homePath}$`), { timeout: 45000 });

        });
    },
});

export { expect };
export { navigationData };
