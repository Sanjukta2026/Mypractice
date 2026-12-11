
import { Page, Locator } from '@playwright/test';

export class TopBarPage {

    readonly page: Page;
    readonly breadcrumb: Locator;
    readonly searchBox: Locator;
    readonly searchResults: Locator;
    readonly notificationsButton: Locator;
    readonly accountButton: Locator;
    readonly pageHeading: Locator;

    constructor(page: Page) {

        this.page = page;

        this.breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });

        this.searchBox = page.getByRole('textbox', { name: 'Search navigation, people, and projects' });

        this.searchResults = page.getByRole('listbox', { name: 'Search results' });

        this.notificationsButton = page.getByRole('button', { name: /^Notifications/ });

        this.accountButton = page.getByRole('button', { name: /^Account/ });

        this.pageHeading = page.locator('main h1').first();
    }

    async search(text: string) {

        await this.searchBox.fill(text);

    }

    async selectSearchResult(name: string) {

        await this.searchResults.getByRole('button', { name }).first().click();

    }

    async signOut() {

        await this.accountButton.click();

        await this.page.getByRole('menuitem', { name: 'Sign out' }).click();

    }

}
