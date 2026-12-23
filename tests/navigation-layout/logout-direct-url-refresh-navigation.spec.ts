
import { test, expect, navigationData } from '../../fixtures/navigation-fixtures';

const projectManager = navigationData.roles.find(role => role.role === 'Project Manager')!;

test('Sync-2 | Verify logout, direct URL access, page refresh and browser back/forward', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, topBar, signInAs }) => {

    await test.step('Not logged in: opening an app URL goes to the login page', async () => {

        await page.goto('/admin/users');

        await expect(page).toHaveURL(/\/login$/);

    });

    await signInAs(projectManager);

    await test.step('Browser back and forward move between pages', async () => {

        await sidebar.clickLink('/my-reports/overview');
        await expect(page).toHaveURL(/\/my-reports\/overview$/);

        await sidebar.clickLink('/my-reports/utilization');
        await expect(page).toHaveURL(/\/my-reports\/utilization$/);

        await page.goBack();
        await expect(page).toHaveURL(/\/my-reports\/overview$/);

        await page.goForward();
        await expect(page).toHaveURL(/\/my-reports\/utilization$/);

    });

    await test.step('Refresh keeps the user logged in on the same page, and the logo leads to the role dashboard', async () => {

        await page.reload();

        await expect(page).toHaveURL(/\/my-reports\/utilization$/);
        await expect(sidebar.sidebar).toBeVisible();

        await sidebar.clickLogo();

        await expect(page).toHaveURL(new RegExp(`${projectManager.homePath}$`));

        await page.reload();

        await expect(page).toHaveURL(new RegExp(`${projectManager.homePath}$`));
        await expect(sidebar.sidebar).toBeVisible();

    });

    await test.step('Opening another role URL directly shows the role dashboard', async () => {

        await page.goto('/admin/users');

        await expect(page).toHaveURL(new RegExp(`${projectManager.homePath}$`));

    });

    await test.step('Logout returns to login and blocks the way back', async () => {

        await topBar.signOut();
        await expect(page).toHaveURL(/\/login$/);

        // Back must not give access to the app again (the page is empty or shows login)
        await page.goBack();
        await expect(sidebar.sidebar).toBeHidden();
        await expect(topBar.accountButton).toBeHidden();

        await page.goto(projectManager.homePath);
        await expect(page).toHaveURL(/\/login$/);

    });

});
