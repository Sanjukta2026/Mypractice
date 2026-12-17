import { Page, Locator, expect } from '@playwright/test';

export type LineItem = {
    category: string;
    hours: string;
    description: string;
    status: string;
};

export class DailyLogPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly dateInput: Locator;
    readonly addLineItemButton: Locator;
    readonly nextDayPlan: Locator;
    readonly submitButton: Locator;
    readonly confirmButton: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.dateInput = page.locator('main input[placeholder="Select date"]');

        this.addLineItemButton = page.locator('main').getByRole('button', { name: 'Add line item' });

        this.nextDayPlan = page.getByPlaceholder('What are you planning to work on tomorrow?');

        this.submitButton = page.locator('main').getByRole('button', { name: 'Submit log' });

        this.confirmButton = page.getByRole('button', { name: 'Confirm', exact: true });
    }

    // The page opens on the given day with ?date=yyyy-mm-dd
    async open(isoDate: string) {

        await this.page.goto(`/eod/submit?date=${isoDate}`);

        await expect(this.heading).toHaveText('Daily Log');

        await expect(this.dateInput).toBeVisible();

    }

    // The newest item is the last one: its category is the only one still empty
    async addLineItem(item: LineItem) {

        await this.addLineItemButton.first().click();

        await this.main.getByText('Select category…').first().click();

        await this.page.getByRole('option', { name: item.category, exact: true }).click();

        await this.main.getByRole('button', { name: item.hours, exact: true }).last().click();

        await this.main.getByPlaceholder('Describe what you worked on (min 3 chars)').last().fill(item.description);

        await this.main.locator('button[id^="dl-line-"][id$="-status"]').last().click();

        await this.page.getByRole('option', { name: item.status, exact: true }).click();

    }

    // Fills the day and sends it for review. The app asks to confirm before it is routed
    async submitEntry(isoDate: string, items: LineItem[], plan: string) {

        await this.open(isoDate);

        for (const item of items) {

            await this.addLineItem(item);

        }

        await this.nextDayPlan.fill(plan);

        await this.submitButton.click();

        await expect(this.confirmButton).toBeVisible();

        await this.confirmButton.click();

        // The entry is only with the reviewer once the app says so. Leaving earlier keeps it as a draft
        await expect(this.page.getByText('Daily log submitted').first()).toBeVisible();

        await expect(this.main.getByText('This log has been submitted and is awaiting review.')).toBeVisible();

    }

}
