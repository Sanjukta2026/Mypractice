import { Page, Locator, expect } from '@playwright/test';
import flowsData from '../test-data/flowsdata.json';

// The page a user has to pass before the first use of the account and after a password reset (/force-change-password)
export class ChangePasswordPage {

    readonly page: Page;
    readonly newPassword: Locator;
    readonly confirmPassword: Locator;
    readonly submit: Locator;

    constructor(page: Page) {

        this.page = page;

        const fields = page.locator('input[autocomplete="new-password"]');

        this.newPassword = fields.nth(0);

        this.confirmPassword = fields.nth(1);

        this.submit = page.getByRole('button', { name: flowsData.changePassword.button });

    }

    async waitForLoaded() {

        await expect(this.page).toHaveURL(new RegExp(`${flowsData.changePassword.path}$`));

        await expect(this.submit).toBeVisible();

    }

    async fill(password: string, confirmation = password) {

        await this.newPassword.fill(password);

        await this.confirmPassword.fill(confirmation);

    }

    // A valid new password takes the user into the app. The change is slow on a busy server: the page says "Updating password…" meanwhile
    async set(password: string) {

        await this.fill(password);

        await this.submit.click();

        await expect(this.page).not.toHaveURL(new RegExp(`${flowsData.changePassword.path}$`), { timeout: 60000 });

    }

}
