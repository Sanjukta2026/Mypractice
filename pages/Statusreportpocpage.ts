import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { waitForStableText } from '../utils/Pageutil';

export type PocRow = { code: string; project: string; status: string; manager: string; reason: string };

// "Status Report POC coverage": the projects that have no valid POC for the status report
export class StatusReportPocPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly remindButton: Locator;
    readonly rows: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');
        this.heading = page.getByRole('heading', { name: 'Status Report POC coverage', exact: true });
        this.remindButton = page.getByRole('button', { name: 'Remind PMs', exact: true });
        this.rows = this.main.locator('tbody tr');

    }

    async waitForLoaded() {

        await expect(this.heading).toBeVisible({ timeout: 60000 });
        await expect(this.remindButton).toBeVisible();

        // The table is filled after the page is shown: wait for a row, or for the page to stop changing when no project is listed
        await expect(this.rows.first()).toBeVisible({ timeout: 8000 }).catch(() => { });

        await waitForStableText(this.main);

    }

    async columns(): Promise<string[]> {

        return (await this.main.locator('thead th').allInnerTexts()).map(normalizeText);

    }

    async coverage(): Promise<PocRow[]> {

        const rows = await this.rows.evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

        return rows.filter(cells => cells.length >= 5).map(cells => ({
            code: normalizeText(cells[0]),
            project: normalizeText(cells[1]),
            status: normalizeText(cells[2]),
            manager: normalizeText(cells[3]),
            reason: normalizeText(cells[4]),
        }));

    }

}
