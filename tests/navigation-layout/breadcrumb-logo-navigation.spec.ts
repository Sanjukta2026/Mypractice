
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

const employee = navigationData.roles.find(role => role.role === 'Employee')!;

test('Sync-2 | Verify breadcrumb, logo navigation and page title', { tag: '@regression' }, async ({ page, sidebar, topBar, signInAs }) => {

    await signInAs(employee);

    await sidebar.clickLink('/my-projects');

    await test.step('Breadcrumb shows the current page', async () => {

        await expect(page).toHaveURL(/\/my-projects$/);
        await expect(topBar.breadcrumb).toContainText('Sync');
        await expect(topBar.breadcrumb).toContainText('My Projects');

    });

    await test.step('Current page is highlighted in the sidebar', async () => {

        await expect(sidebar.linkByPath('/my-projects')).toHaveAttribute('aria-current', /.+/);

    });

    await test.step('Page title', async () => {

        await expect(page).toHaveTitle('NForce Sync');

    });

    await test.step('Logo takes the user back to the dashboard', async () => {

        await sidebar.clickLogo();

        await expect(page).toHaveURL(new RegExp(`${employee.homePath}$`));
        await expect(topBar.breadcrumb).toContainText('My Dashboard');

    });

});
