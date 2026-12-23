
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;

test('Sync-2 | Verify sidebar collapse, expand and small-screen menu', { tag: '@regression' }, async ({ page, sidebar, signInAs }) => {

    await signInAs(superAdmin);

    await test.step('Collapse and expand the Administration group', async () => {

        await expect(sidebar.linkByPath('/admin/org-masters')).toBeVisible();

        await sidebar.collapseGroup('Administration');

        await expect(sidebar.groupButton('Administration')).toHaveAttribute('aria-expanded', 'false');
        await expect(sidebar.linkByPath('/admin/org-masters')).toBeHidden();

        await sidebar.expandGroup('Administration');

        await expect(sidebar.groupButton('Administration')).toHaveAttribute('aria-expanded', 'true');
        await expect(sidebar.linkByPath('/admin/org-masters')).toBeVisible();

    });

    await test.step('Small screen: menu opens as a drawer, closes and navigates', async () => {

        await page.setViewportSize({ width: 800, height: 900 });

        await expect(sidebar.sidebar).toBeHidden();
        await expect(sidebar.openNavigationButton).toBeVisible();

        // Open and close
        await sidebar.openNavigationButton.click();
        await expect(sidebar.sidebar).toBeVisible();

        await sidebar.closeNavigationButton.click();
        await expect(sidebar.sidebar).toBeHidden();

        // Open, choose a link, drawer closes
        await sidebar.openNavigationButton.click();
        await sidebar.clickLink('/admin/org-masters');

        await expect(page).toHaveURL(/\/admin\/org-masters$/);
        await expect(sidebar.sidebar).toBeHidden();

    });

    await test.step('Large screen: sidebar is shown again', async () => {

        await page.setViewportSize({ width: 1280, height: 900 });

        await expect(sidebar.sidebar).toBeVisible();
        await expect(sidebar.openNavigationButton).toBeHidden();

    });

});
