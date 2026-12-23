import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { parseDateInput } from '../utils/Dateutil';
import { waitUntilStable } from '../utils/Pageutil';

export type EodDay = {
    date: Date;
    text: string;
    hours: number;
    status: string;
};

// My EOD History, as far as the approvals tests need it: find the days that still have no entry, and read the status of a day
export class EodDaysPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly statusFilter: Locator;
    readonly fromDate: Locator;
    readonly toDate: Locator;
    readonly rows: Locator;
    readonly nextPage: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.statusFilter = page.getByRole('combobox', { name: 'Filter by status' });

        this.fromDate = page.getByRole('textbox', { name: 'From', exact: true });

        this.toDate = page.getByRole('textbox', { name: 'To', exact: true });

        // Every history row is a button that starts with its date, for example "08-12-2026 ..."
        this.rows = page.getByRole('button', { name: /^\d{2}-\d{2}-\d{4}/ });

        this.nextPage = page.getByRole('button', { name: 'Next page' });
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.heading).toHaveText('My EOD History');

        await expect(this.rows.first()).toBeVisible();

    }

    async filterByStatus(status: string) {

        await this.statusFilter.selectOption({ label: status });

    }

    async filterByDates(from: string, to: string) {

        await this.fromDate.fill(from);
        await this.toDate.fill(to);

        await this.toDate.press('Tab');

    }

    // The cells of every row of the current page: date, project, task, hours, status
    async pageEntries(): Promise<EodDay[]> {

        const rows = await this.rows.evaluateAll(rows => rows.map(row => ({
            cells: Array.from(row.children).map(cell => (cell as HTMLElement).innerText.trim()),
            text: (row as HTMLElement).innerText,
        })));

        return rows.map(row => ({
            date: parseDateInput(row.cells[0]),
            text: normalizeText(row.text),
            // "8.0 / 8.0h" and "0.0h" both give the logged hours
            hours: Number(row.cells[3].match(/^(\d+(?:\.\d+)?)/)?.[1] ?? 0),
            status: row.cells[4],
        }));

    }

    // The rows of every page with the current filters
    async collectEntries(): Promise<EodDay[]> {

        const entries: EodDay[] = [];

        for (let pageNumber = 0; pageNumber < 50; pageNumber++) {

            const current = await this.pageEntries();

            entries.push(...current);

            if (await this.nextPage.count() === 0 || await this.nextPage.isDisabled() || current.length === 0) {
                break;
            }

            await this.nextPage.click();

            await expect.poll(async () => (await this.pageEntries())[0]?.text).not.toBe(current[0].text);

        }

        return entries;

    }

    // The status of the day as the server has it now. The history keeps what it fetched when it was opened: it is loaded again for every read
    async freshStatusOf(isoDay: string): Promise<string | undefined> {

        await this.page.reload();

        await this.waitForLoaded();

        // A row shows its plain status first and the one of the reviewer a moment later: the rows are read once their statuses stopped changing
        await waitUntilStable(async () => (await this.pageEntries()).map(entry => entry.status), 1500);

        const day = (await this.pageEntries()).find(entry => `${entry.date.getFullYear()}-${String(entry.date.getMonth() + 1).padStart(2, '0')}-${String(entry.date.getDate()).padStart(2, '0')}` === isoDay);

        return day?.status;

    }

}
