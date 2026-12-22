import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { parseDateInput } from '../utils/Dateutil';

// The parts of "My EOD History" that the Employee dashboard tests need
export class EmployeeEodHistoryPage {

    readonly page: Page;
    readonly heading: Locator;
    readonly fromDate: Locator;
    readonly toDate: Locator;
    readonly rows: Locator;
    readonly pagination: Locator;
    readonly nextPage: Locator;
    readonly previousPage: Locator;

    constructor(page: Page) {

        this.page = page;

        this.heading = page.locator('main h1').first();

        this.fromDate = page.getByRole('textbox', { name: 'From', exact: true });

        this.toDate = page.getByRole('textbox', { name: 'To', exact: true });

        // Every history row is a button that starts with its date, for example "08-12-2026 NForce Sync ..."
        this.rows = page.getByRole('button', { name: /^\d{2}-\d{2}-\d{4}/ });

        this.pagination = page.getByText(/^Showing \d+ to \d+ of \d+ results$/);

        this.nextPage = page.getByRole('button', { name: 'Next page' });

        this.previousPage = page.getByRole('button', { name: 'Previous page' });
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.heading).toHaveText('My EOD History', { timeout: 60000 });

        await expect(this.rows.first()).toBeVisible();

    }

    async filterByDates(from: string, to: string) {

        await this.fromDate.fill(from);

        await this.toDate.fill(to);

        await this.toDate.press('Tab');

    }

    // "Showing 11 to 20 of 29 results"
    async getPagination(): Promise<{ from: number; to: number; total: number }> {

        const text = normalizeText(await this.pagination.innerText());

        const match = text.match(/Showing (\d+) to (\d+) of (\d+) results/)!;

        return { from: Number(match[1]), to: Number(match[2]), total: Number(match[3]) };

    }

    // Dates of the rows shown on the current page
    async rowDates(): Promise<Date[]> {

        const texts = await this.rows.evaluateAll(rows => rows.map(row => (row as HTMLElement).innerText.trim().slice(0, 10)));

        return texts.map(parseDateInput);

    }

    async rowTexts(): Promise<string[]> {

        const texts = await this.rows.evaluateAll(rows => rows.map(row => (row as HTMLElement).innerText));

        return texts.map(normalizeText);

    }

}
