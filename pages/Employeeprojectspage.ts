import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';

// The parts of "My Projects" that the Employee dashboard tests need
export class EmployeeProjectsPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly rows: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.rows = page.locator('tbody tr');
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.heading).toHaveText('My Projects');

        await expect(this.rows.first()).toBeVisible();

    }

    // "Assigned Projects (1)" -> 1
    async assignedCount(): Promise<number> {

        const text = normalizeText(await this.main.innerText());

        return Number(text.match(/Assigned Projects \((\d+)\)/i)![1]);

    }

}
