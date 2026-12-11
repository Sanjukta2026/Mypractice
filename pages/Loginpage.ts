
import { Page, Locator } from '@playwright/test';

export class LoginPage {

    readonly page: Page;
    readonly username: Locator;
    readonly password: Locator;
    readonly loginButton: Locator;

    constructor(page: Page) {

        this.page = page;

        this.username = page.getByPlaceholder('you@nforceone.com');

        this.password = page.locator('input[autocomplete="current-password"]');

        this.loginButton = page.getByRole('button', { name: 'Sign in' });

        //this.showPasswordButton = page.getByRole('button', { name: 'Show password' });
    }

    async navigate() {

        await this.page.goto('/web/index.php/auth/login');

    }

    async enterUsername(username: string) {

        await this.username.fill(username);

    }

    async enterPassword(password: string) {

        await this.password.fill(password);

    }

    async clickLogin() {

        await this.loginButton.click();

    }

    async login(username: string, password: string) {

        await this.enterUsername(username);

        await this.enterPassword(password);

        await this.clickLogin();

    }

}
