import { Page, Locator, expect } from '@playwright/test';
import { EodDaysPage } from './Eoddayspage';

// The End-of-Day Report an Employee fills in (/eod/submit)
export class EndOfDayReportPage {

    readonly page: Page;
    readonly heading: Locator;
    readonly categoryButton: Locator;

    constructor(page: Page) {

        this.page = page;

        this.heading = page.locator('main h1').first();

        this.categoryButton = page.locator('main button', { hasText: /^Category$/ }).first();

    }

    async open(isoDate: string) {

        await this.page.goto(`/eod/submit?date=${isoDate}`);

        await expect(this.heading).toHaveText('End-of-Day Report');

    }

    // The categories the form offers for a task, as they are listed in its category dropdown
    async categoryOptions(isoDate: string): Promise<string[]> {

        await this.open(isoDate);

        await this.categoryButton.click();

        await expect(this.page.getByRole('option').first()).toBeVisible();

        const options = (await this.page.getByRole('option').allInnerTexts()).map(text => text.trim());

        await this.page.keyboard.press('Escape');

        return options;

    }

    // The projects the form offers for a task
    async projectOptions(isoDate: string): Promise<string[]> {

        await this.open(isoDate);

        await this.page.locator('main button', { hasText: /^Project$/ }).first().click();

        await expect(this.page.getByRole('option').first()).toBeVisible();

        const options = (await this.page.getByRole('option').allInnerTexts()).map(text => text.trim());

        await this.page.keyboard.press('Escape');

        return options;

    }

    // The newest working day of the signed-in employee that has no entry yet: the form is open for it
    async latestOpenDay(history: EodDaysPage): Promise<string | null> {

        await history.waitForLoaded();
        await history.filterByStatus('Missing');

        await expect.poll(async () => (await history.pageEntries()).every(entry => entry.status === 'Missing')).toBe(true);

        const days = (await history.collectEntries()).map(entry => entry.date).sort((first, second) => second.getTime() - first.getTime());

        if (days.length === 0) return null;

        const day = days[0];

        return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

    }

}
