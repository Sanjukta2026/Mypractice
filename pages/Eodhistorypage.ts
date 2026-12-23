
import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { parseDateInput } from '../utils/Dateutil';

export type EodEntry = {
    date: Date;
    project: string;
    task: string;
    text: string;
    hours: number;
    status: string;
};

export class EodHistoryPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly searchBox: Locator;
    readonly statusFilter: Locator;
    readonly fromDate: Locator;
    readonly toDate: Locator;
    readonly sortButton: Locator;
    readonly rows: Locator;
    readonly entries: Locator;
    readonly pagination: Locator;
    readonly previousPage: Locator;
    readonly nextPage: Locator;
    readonly emptyMessage: Locator;
    readonly clearFilter: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.searchBox = page.getByRole('textbox', { name: 'Search', exact: true });

        this.statusFilter = page.getByRole('combobox', { name: 'Filter by status' });

        this.fromDate = page.getByRole('textbox', { name: 'From', exact: true });

        this.toDate = page.getByRole('textbox', { name: 'To', exact: true });

        this.sortButton = page.getByRole('button', { name: /^Sort by date/ });

        // Every history row is a button that starts with its date, for example "08-12-2026 NForce Sync ..."
        this.rows = page.getByRole('button', { name: /^\d{2}-\d{2}-\d{4}/ });

        this.entries = page.getByText(/^\d+ entr(y|ies)$/);

        this.pagination = page.getByText(/^Showing \d+ to \d+ of \d+ results$/);

        this.previousPage = page.getByRole('button', { name: 'Previous page' });

        this.nextPage = page.getByRole('button', { name: 'Next page' });

        this.emptyMessage = page.getByText('No entries match this filter');

        this.clearFilter = page.getByRole('button', { name: 'Clear filters' });
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.heading).toHaveText('My EOD History');

        await expect(this.rows.first()).toBeVisible();

    }

    // "29 entries" -> 29, "1 entry" -> 1
    async entriesCount(): Promise<number> {

        const text = normalizeText(await this.entries.innerText());

        return Number(text.match(/^(\d+)/)![1]);

    }

    // "Showing 11 to 20 of 29 results"
    async getPagination(): Promise<{ from: number; to: number; total: number }> {

        const text = normalizeText(await this.pagination.innerText());

        const match = text.match(/Showing (\d+) to (\d+) of (\d+) results/)!;

        return { from: Number(match[1]), to: Number(match[2]), total: Number(match[3]) };

    }

    // The page size is what the first page shows when there is a second page. null when everything fits on one page
    async pageSize(): Promise<number | null> {

        if (await this.pagination.count() === 0) {
            return null;
        }

        const { to, total } = await this.getPagination();

        return total > to ? to : null;

    }

    // Dates of the rows shown on the current page, as Date objects
    async rowDates(): Promise<Date[]> {

        const texts = await this.rows.evaluateAll(rows => rows.map(row => (row as HTMLElement).innerText.trim().slice(0, 10)));

        return texts.map(parseDateInput);

    }

    async rowTexts(): Promise<string[]> {

        const texts = await this.rows.evaluateAll(rows => rows.map(row => (row as HTMLElement).innerText));

        return texts.map(normalizeText);

    }

    async search(text: string) {

        await this.searchBox.fill(text);

    }

    async filterByStatus(status: string) {

        await this.statusFilter.selectOption({ label: status });

    }

    async filterByDates(from: string, to: string) {

        await this.fromDate.fill(from);
        await this.toDate.fill(to);

        await this.toDate.press('Tab');

    }

    // Reads the cells of every row of the current page: date, project, task, hours, status
    async pageEntries(): Promise<EodEntry[]> {

        const rows = await this.rows.evaluateAll(rows => rows.map(row => ({
            cells: Array.from(row.children).map(cell => (cell as HTMLElement).innerText.trim()),
            text: (row as HTMLElement).innerText,
        })));

        return rows.map(row => ({
            date: parseDateInput(row.cells[0]),
            project: row.cells[1],
            task: row.cells[2],
            text: normalizeText(row.text),
            // "8.0 / 8.0h" and "0.0h" both give the logged hours
            hours: Number(row.cells[3].match(/^(\d+(?:\.\d+)?)/)?.[1] ?? 0),
            status: row.cells[4],
        }));

    }

    // Reads the rows of every page with the current filters
    async collectEntries(): Promise<EodEntry[]> {

        const entries: EodEntry[] = [];

        for (let pageNumber = 0; pageNumber < 50; pageNumber++) {

            const pageEntries = await this.pageEntries();

            entries.push(...pageEntries);

            if (await this.nextPage.count() === 0 || await this.nextPage.isDisabled()) {
                break;
            }

            await this.nextPage.click();

            await expect.poll(async () => (await this.rowTexts())[0]).not.toBe(pageEntries[0].text);

        }

        return entries;

    }

    // The statuses offered by the filter, without "All"
    async statusOptions(): Promise<string[]> {

        const options = await this.statusFilter.locator('option').allInnerTexts();

        return options.map(option => option.trim()).filter(option => option !== 'All');

    }

}
