import { test, expect, navigationData } from '../fixtures/navigation-fixtures';
import flowsData from '../test-data/flowsdata.json';

// Every role opens its own home page after signing in
for (const role of navigationData.roles) {

    test(`Verify login for ${role.role}`, { tag: ['@smoke', '@sanity', '@regression'] }, async ({ page, signInAs, topBar }) => {

        await signInAs(role);

        await expect(page).toHaveURL(new RegExp(`${role.homePath}$`));

        await expect(topBar.pageHeading).toBeVisible();

    });

}

// An address that belongs to nobody: a wrong password of a real account would count towards its lockout
test('Verify login is refused for unknown credentials', { tag: '@regression' }, async ({ page, loginPage }) => {

    await loginPage.navigate();

    await loginPage.login('nobody.qa@nforceone.com', flowsData.login.wrongPassword);

    await expect(page.getByText(flowsData.login.invalid)).toBeVisible();

    await expect(page).toHaveURL(/\/login$/);

});
