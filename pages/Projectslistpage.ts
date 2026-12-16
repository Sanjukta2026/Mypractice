import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';

// The "Projects & Allocation" list that Admin and Super Admin see
export class ProjectsListPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly count: Locator;
    readonly rows: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.getByRole('heading', { name: 'Projects & Allocation', exact: true });

        this.count = page.getByText(/^\d+ projects?$/);

        this.rows = page.locator('main tbody tr');
    }

    async waitForLoaded() {

        await expect(this.heading).toBeVisible({ timeout: 60000 });

        await expect(this.count).toBeVisible({ timeout: 60000 });

        await expect(this.rows.first()).toBeVisible({ timeout: 60000 });

    }

    // "7 projects" -> 7
    async total(): Promise<number> {

        return Number((await this.count.innerText()).match(/^(\d+)/)![1]);

    }

    // Project name and status of every row: "NForce Sync", "Active"
    async getProjects(): Promise<{ name: string; status: string; headcount: number }[]> {

        const rows = await this.rows.evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

        // Columns: Code, Project name, Type, Client, Timeline, Team lead, Headcount, Status, Actions
        return rows.map(cells => ({ name: normalizeText(cells[1]), status: normalizeText(cells[7]), headcount: Number(normalizeText(cells[6])) }));

    }

}
