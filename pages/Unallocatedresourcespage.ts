import { Page, Locator, expect } from '@playwright/test';

export class UnallocatedResourcesPage {

    readonly page: Page;
    readonly heading: Locator;
    readonly count: Locator;
    readonly rows: Locator;

    constructor(page: Page) {

        this.page = page;

        this.heading = page.getByRole('heading', { name: 'Unallocated Resources', exact: true });

        this.count = page.getByText(/^\d+ unallocated employees?$/);

        this.rows = page.locator('main tbody tr');
    }

    async waitForLoaded() {

        await expect(this.heading).toBeVisible({ timeout: 60000 });

        await expect(this.count).toBeVisible({ timeout: 60000 });

    }

    // "8 unallocated employees" -> 8
    async total(): Promise<number> {

        return Number((await this.count.innerText()).match(/^(\d+)/)![1]);

    }

}
