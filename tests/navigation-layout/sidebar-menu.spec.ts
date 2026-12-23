
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

test('Sync-2 | Verify sidebar menu items and links for all roles', { tag: ['@smoke', '@sanity', '@regression'] }, async ({ page, sidebar, topBar, signInAs }) => {

    // 4 roles x all their sidebar links, so this test needs more than the default 30s
    test.setTimeout(240000);

    for (const role of navigationData.roles) {

        await test.step(`${role.role}: menu, links and greeting`, async () => {

            await signInAs(role);

            await expect(sidebar.linkByPath(role.menu[0].path)).toBeVisible();

            // Greeting on the role's home page
            await expect.soft(topBar.pageHeading)
                .toHaveText(new RegExp(`^Good (Morning|Afternoon|Evening|Night), ${role.displayName}!`));

            // Every link of the role's menu is in the sidebar
            const expectedPaths = [...new Set(role.menu.map(item => item.path))].sort();
            const actualPaths = await sidebar.getLinkPaths();

            expect.soft(expectedPaths.filter(path => !actualPaths.includes(path)), 'Links missing from the sidebar').toEqual([]);

            // Some links depend on the person, for example the approvals of an employee who has reportees, and new features add links:
            // they are allowed when they work like the others. The Administration pages are for the Admin only
            const extraPaths = actualPaths.filter(path => !expectedPaths.includes(path));

            expect.soft(extraPaths.filter(path => path.startsWith('/admin')), 'Administration links shown to a role that does not have them').toEqual([]);

            // An extra link has to work like the others: it opens its page and the breadcrumb shows its label
            for (const path of extraPaths.filter(path => !path.startsWith('/admin'))) {

                test.info().annotations.push({ type: 'extra menu link', description: `${role.role}: ${path} is not in navigationdata.json` });

                const label = (await sidebar.linkByPath(path).innerText()).trim();

                await sidebar.clickLink(path);

                await expect.soft(page, `${path} opens its page`).toHaveURL(new RegExp(`${path}$`));

                await expect.soft(topBar.breadcrumb).toContainText(label);

            }

            // Every link opens the correct page
            for (const item of role.menu) {

                await sidebar.clickLink(item.path);

                await expect.soft(page).toHaveURL(new RegExp(`${item.path}$`));

                await expect.soft(topBar.breadcrumb).toContainText(item.label);

            }

        });

    }

});
