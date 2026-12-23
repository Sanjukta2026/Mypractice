
import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';

export type ProjectRow = {
    name: string;
    code: string;
    client: string;
    status: string;
    startDate: string;
    endDate: string;
    teamLead: string;
};

export class MyProjectsPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly searchBox: Locator;
    readonly statusFilter: Locator;
    readonly table: Locator;
    readonly rows: Locator;
    readonly pagination: Locator;
    readonly emptyMessage: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.searchBox = page.getByRole('textbox', { name: /Search assigned projects/ });

        this.statusFilter = page.getByRole('combobox', { name: /Filter assigned projects by status/ });

        this.table = page.getByRole('table');

        this.rows = page.locator('tbody tr');

        this.pagination = page.getByText(/^Showing \d+ to \d+ of \d+ projects$|^Showing 0 of 0 projects$/);

        this.emptyMessage = page.getByText('No matching projects found.');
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

    projectButton(name: string): Locator {

        return this.page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}$`) });

    }

    async search(text: string) {

        await this.searchBox.fill(text);

    }

    async filterByStatus(status: string) {

        await this.statusFilter.selectOption({ label: status });

    }

    // "Showing 1 to 10 of 23 projects" -> 23
    async totalProjects(): Promise<number> {

        const text = normalizeText(await this.pagination.innerText());

        return Number(text.match(/of (\d+) projects/)?.[1] ?? 0);

    }

    // The first cell holds the project name and its code on two lines
    async getProjectRows(): Promise<ProjectRow[]> {

        const rows = await this.rows.evaluateAll(rows => rows.map(row => Array.from(row.querySelectorAll('td')).map(cell => (cell as HTMLElement).innerText)));

        return rows.map(cells => {

            const [name, code] = cells[0].split('\n').map(part => part.trim());

            return {
                name,
                code: code ?? '',
                client: cells[1].trim(),
                status: cells[2].trim(),
                startDate: cells[3].trim(),
                endDate: cells[4].trim(),
                teamLead: cells[5].trim(),
            };

        });

    }

    // The statuses offered by the filter, without the "Filter by status" placeholder
    async statusOptions(): Promise<string[]> {

        const options = await this.statusFilter.locator('option').allInnerTexts();

        return options.map(option => option.trim()).slice(1);

    }

}
