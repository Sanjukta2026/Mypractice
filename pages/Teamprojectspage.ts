import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';
import { waitForStableText } from '../utils/Pageutil';

export type AssignedProject = {
    name: string;
    code: string;
    client: string;
    status: string;
    startDate: string;
    endDate: string;
    teamSize: number;
};

export type Category = {
    name: string;
    description: string;
    status: string;
};

// Team Lead > Projects I Lead (/team/projects): the "My Projects" tab and the "Category Management" tab
export class TeamProjectsPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly table: Locator;
    readonly rows: Locator;
    readonly pagination: Locator;
    readonly projectSearch: Locator;
    readonly projectStatusFilter: Locator;
    readonly categorySearch: Locator;
    readonly categoryStatusFilter: Locator;
    readonly newCategoryButton: Locator;
    readonly dialog: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        // The details of a project open a second table below the list
        this.table = page.getByRole('table').first();

        this.rows = this.table.locator('tbody tr');

        this.pagination = page.getByText(/^Showing \d+ to \d+ of \d+ (projects|categories)$|^Showing 0 of 0 (projects|categories)$/);

        this.projectSearch = page.getByRole('textbox', { name: 'Search assigned projects by name or code' });

        this.projectStatusFilter = page.getByLabel('Filter assigned projects by status');

        this.categorySearch = page.getByRole('textbox', { name: 'Search existing categories by name or description' });

        this.categoryStatusFilter = page.getByLabel('Filter existing categories by status');

        this.newCategoryButton = page.getByRole('button', { name: 'New Category' });

        this.dialog = page.getByRole('dialog');
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('My Projects', { timeout: 60000 });

        await expect(this.table).toBeVisible({ timeout: 60000 });

        await waitForStableText(this.main);

    }

    tab(name: string): Locator {

        return this.page.getByRole('tab', { name });

    }

    async openCategories() {

        await this.tab('Category Management').click();

        await expect(this.heading).toHaveText('Category Management');

        await expect(this.table).toBeVisible();

        await waitForStableText(this.main);

    }

    async openProjects() {

        await this.tab('My Projects').click();

        await expect(this.heading).toHaveText('My Projects');

        await waitForStableText(this.main);

    }

    async columns(): Promise<string[]> {

        return (await this.table.locator('th').allInnerTexts()).map(normalizeText);

    }

    // "Assigned Projects (2)"
    async assignedCount(): Promise<number> {

        return Number((await this.main.innerText()).match(/Assigned Projects \((\d+)\)/)![1]);

    }

    // "Showing 1 to 2 of 2 projects" -> 2
    async total(): Promise<number> {

        const text = normalizeText(await this.pagination.innerText());

        return Number(text.match(/of (\d+)/)?.[1] ?? 0);

    }

    async projects(): Promise<AssignedProject[]> {

        const cells = await this.rows.evaluateAll(rows => rows.map(row => [...row.querySelectorAll('td')].map(cell => (cell as HTMLElement).innerText.trim())));

        // A search with no match leaves one row with a message
        return cells.filter(row => row.length >= 6).map(row => {

            const [name, code] = row[0].split('\n').map(part => part.trim());

            return { name, code, client: row[1], status: row[2], startDate: row[3], endDate: row[4], teamSize: Number(row[5]) };

        });

    }

    async categories(): Promise<Category[]> {

        const cells = await this.rows.evaluateAll(rows => rows.map(row => [...row.querySelectorAll('td')].map(cell => (cell as HTMLElement).innerText.trim())));

        return cells.filter(row => row.length >= 3).map(row => ({ name: row[0], description: row[1], status: row[2] }));

    }

    projectRow(name: string): Locator {

        return this.rows.filter({ hasText: name });

    }

    // Only the project name opens the details, not the rest of the row
    projectLink(name: string): Locator {

        return this.projectRow(name).getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) });

    }

    // The details of a project open in a dialog: "Project Name ... Assigned Employees (2) ..."
    async projectDetails(): Promise<{ name: string; client: string; status: string; startDate: string; endDate: string; employees: string[] } | null> {

        const text = normalizeText(await this.dialog.innerText());

        const match = text.match(/Project Name (.+?) Client (.+?) Status (.+?) Start Date (.+?) End Date (.+?) Assigned Employees \((\d+)\) S\.NO EMPLOYEE NAME (.*?)(?: Showing|$)/);

        if (!match) return null;

        const employees = [...match[7].matchAll(/\d+ (.+?)(?= \d+ |$)/g)].map(entry => entry[1]);

        return { name: match[1], client: match[2], status: match[3], startDate: match[4], endDate: match[5], employees };

    }

    async closeDetails() {

        await this.dialog.getByRole('button', { name: 'Close dialog' }).click();

        await expect(this.dialog).toHaveCount(0);

    }

    actionsButton(categoryName: string): Locator {

        return this.page.getByRole('button', { name: `Actions for ${categoryName}`, exact: true });

    }

    async chooseAction(categoryName: string, action: 'Edit' | 'Delete') {

        await this.actionsButton(categoryName).click();

        await this.page.getByRole('menuitem', { name: action }).click();

    }

    // Fills the New Category / Edit Category dialog
    async fillCategory(values: { name?: string; description?: string; status?: 'Active' | 'Inactive' }) {

        if (values.name !== undefined) await this.dialog.getByRole('textbox').first().fill(values.name);

        if (values.description !== undefined) await this.dialog.getByRole('textbox').nth(1).fill(values.description);

        if (values.status) await this.dialog.locator('select').selectOption({ label: values.status });

    }

    async searchCategory(text: string) {

        await this.categorySearch.fill(text);

        await waitForStableText(this.main);

    }

    categoryRow(name: string): Locator {

        return this.rows.filter({ has: this.page.getByText(name, { exact: true }) });

    }

    static nameOf(text: string): RegExp {

        return new RegExp(`^${escapeRegExp(text)}$`);

    }

}
