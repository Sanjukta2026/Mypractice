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

    // The list is shown a page at a time: every page is read, and the list is left on its first page
    private async everyPage<T>(read: () => Promise<T[]>): Promise<T[]> {

        const nextPage = this.page.getByRole('button', { name: 'Next page' });
        const previousPage = this.page.getByRole('button', { name: 'Previous page' });
        const footer = this.page.getByText(/^Showing \d+ to \d+ of \d+ projects$/);

        const start = async () => Number(((await footer.innerText().catch(() => 'Showing 1 to 1 of 1 projects')).match(/Showing (\d+)/)![1]));

        // Back to the first page first
        while (await previousPage.count() > 0 && await previousPage.isEnabled()) {

            const before = await start();

            await previousPage.click();

            await expect.poll(start).toBeLessThan(before);

        }

        const all: T[] = [];

        for (let guard = 0; guard < 50; guard++) {

            all.push(...await read());

            if (await nextPage.count() === 0 || !await nextPage.isEnabled()) break;

            const before = await start();

            await nextPage.click();

            await expect.poll(start).toBeGreaterThan(before);

        }

        return all;

    }

    // Project name and status of every row of every page: "NForce Sync", "Active"
    async getProjects(): Promise<{ name: string; status: string; headcount: number }[]> {

        return this.everyPage(() => this.readProjects());

    }

    // Every column of every row of every page
    async getDetails(): Promise<{ code: string; name: string; client: string; teamLead: string; status: string }[]> {

        return this.everyPage(() => this.readDetails());

    }

    // Project name and status of every row: "NForce Sync", "Active"
    private async readProjects(): Promise<{ name: string; status: string; headcount: number }[]> {

        const rows = await this.rows.evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

        // Columns: Code, Project name, Type, Client, Timeline, Team lead, Headcount, Status, Actions
        return rows.map(cells => ({ name: normalizeText(cells[1]), status: normalizeText(cells[7]), headcount: Number(normalizeText(cells[6])) }));

    }

    // Every column of every row of the page that is open
    private async readDetails(): Promise<{ code: string; name: string; client: string; teamLead: string; status: string }[]> {

        const rows = await this.rows.evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

        return rows.map(cells => ({ code: normalizeText(cells[0]), name: normalizeText(cells[1]), client: normalizeText(cells[3]), teamLead: normalizeText(cells[5]), status: normalizeText(cells[7]) }));

    }

}
