
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

test('Sync-2 | Verify sidebar menu items and links for all roles', { tag: '@sanity' }, async ({ page, sidebar, topBar, signInAs }) => {

    // 4 roles x all their sidebar links, so this test needs more than the default 30s
    test.setTimeout(240000);

    for (const role of navigationData.roles) {

        await test.step(`${role.role}: menu, links and greeting`, async () => {

            await signInAs(role);

            await expect(sidebar.linkByPath(role.menu[0].path)).toBeVisible();

            // Greeting on the role's home page
            await expect.soft(topBar.pageHeading)
                .toHaveText(new RegExp(`^Good (Morning|Afternoon|Evening|Night), ${role.displayName}!`));

            // Sidebar shows exactly the menu of this role (nothing missing, nothing extra)
            const expectedPaths = [...new Set(role.menu.map(item => item.path))].sort();

            expect.soft(await sidebar.getLinkPaths()).toEqual(expectedPaths);

            // Every link opens the correct page
            for (const item of role.menu) {

                await sidebar.clickLink(item.path);

                await expect.soft(page).toHaveURL(new RegExp(`${item.path}$`));

                await expect.soft(topBar.breadcrumb).toContainText(item.label);

            }

        });

    }

});
