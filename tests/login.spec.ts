
import { test, expect } from '../fixtures/test-fixtures';
import users from '../test-data/User.json';

for (const user of users) {

    test(`Verify login for ${user.role}`, async ({ loginPage, page }) => {

        const password = process.env.LOGIN_PASSWORD;

        if (!password) {
            throw new Error('LOGIN_PASSWORD is missing in config/qa.env');
        }

        // Open application login page
        await loginPage.navigate();

        // Login using test data
        await loginPage.login(user.username, password);

        // Verify that login page is no longer displayed
        await expect(page).not.toHaveURL(/\/login$/);

    });

}
