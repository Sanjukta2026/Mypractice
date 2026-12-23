import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';

export class BusinessRulesPage {

    readonly page: Page;
    readonly heading: Locator;
    readonly holidayRows: Locator;

    constructor(page: Page) {

        this.page = page;

        this.heading = page.locator('main h1').first();

        // Only the holiday table has rows with a dated first column
        this.holidayRows = page.locator('main tbody tr').filter({ hasText: /\d{2}-\d{2}-\d{4}/ });
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('Business Rules', { timeout: 60000 });

        await expect(this.holidayRows.first()).toBeVisible({ timeout: 60000 });

    }

    // Holiday name and date: { name: 'Christmas', date: '25-12-2026' }
    async getHolidays(): Promise<{ name: string; date: string }[]> {

        const rows = await this.holidayRows.evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

        return rows.map(cells => ({ name: normalizeText(cells[0]), date: normalizeText(cells[1]) }));

    }

}
