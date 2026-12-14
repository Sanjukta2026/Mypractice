import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';

export class UserManagementPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly pagination: Locator;
    readonly clearFilters: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.pagination = page.getByText(/^Showing \d+ to \d+ of \d+ users?$/);

        this.clearFilters = page.getByRole('button', { name: 'Clear filters' });
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('User Management', { timeout: 60000 });

        await expect(this.pagination).toBeVisible({ timeout: 60000 });

    }

    // The filter buttons are called "Role", "Department", "Location" and "Status".
    // Once a value is picked the button reads "Role: Admin".
    filterButton(name: string): Locator {

        return this.main.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}\\b`) }).first();

    }

    // Option names can carry a count, for example "Active (21)"
    private option(name: string): Locator {

        return this.page.getByRole('option', { name: new RegExp(`^${escapeRegExp(name)}(\\s|$)`) });

    }

    async choose(filterName: string, optionName: string) {

        await this.filterButton(filterName).click();

        await this.option(optionName).click();

    }

    // "Showing 1 to 11 of 22 users" -> 22
    async total(): Promise<number> {

        const text = normalizeText(await this.pagination.innerText());

        return Number(text.match(/of (\d+) users?/)![1]);

    }

    // Opens the Status filter and reads "All (22)", "Active (21)", "Inactive (1)"
    async statusCounts(): Promise<Record<string, number>> {

        await this.filterButton('Status').click();

        const options = await this.page.getByRole('option').allInnerTexts();

        await this.page.keyboard.press('Escape');

        const counts: Record<string, number> = {};

        for (const option of options) {

            const match = normalizeText(option).match(/^(.+?) \((\d+)\)$/);

            if (match) {
                counts[match[1]] = Number(match[2]);
            }
        }

        return counts;

    }

    async clear() {

        if (await this.clearFilters.isVisible()) {
            await this.clearFilters.click();
        }

    }

}
