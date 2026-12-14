
import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';

export class ManagerDashboardPage {

    readonly page: Page;
    readonly greeting: Locator;
    readonly main: Locator;
    readonly presetGroup: Locator;
    readonly fromDate: Locator;
    readonly toDate: Locator;
    readonly projectTable: Locator;
    readonly resourceTable: Locator;
    readonly missingEodTable: Locator;
    readonly projectSearch: Locator;
    readonly resourceSearch: Locator;
    readonly missingEodSearch: Locator;
    readonly projectPagination: Locator;
    readonly resourcePagination: Locator;
    readonly missingEodPagination: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.greeting = page.locator('main h1').first();

        this.presetGroup = page.getByRole('group', { name: 'Date range presets' });

        this.fromDate = page.getByRole('textbox', { name: /^From/ });

        this.toDate = page.getByRole('textbox', { name: /^To/ });

        // The page has three tables, in this order
        this.projectTable = page.getByRole('table').nth(0);
        this.resourceTable = page.getByRole('table').nth(1);
        this.missingEodTable = page.getByRole('table').nth(2);

        this.projectSearch = page.getByRole('searchbox', { name: 'Search project...' });
        this.resourceSearch = page.getByRole('searchbox', { name: 'Search employee' }).nth(0);
        this.missingEodSearch = page.getByRole('searchbox', { name: 'Search employee' }).nth(1);

        this.projectPagination = page.getByText(/^Showing \d+ to \d+ of \d+ projects$/);
        this.resourcePagination = page.getByText(/^Showing \d+ to \d+ of \d+ employees$/).nth(0);
        this.missingEodPagination = page.getByText(/^Showing \d+ to \d+ of \d+ employees$/).nth(1);
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.greeting).toBeVisible();

        await expect(this.projectTable.locator('tbody tr').first()).toBeVisible();

    }

    filter(name: string): Locator {

        return this.page.getByRole('combobox', { name });

    }

    presetButton(name: string): Locator {

        return this.presetGroup.getByRole('button', { name, exact: true });

    }

    async selectPreset(name: string) {

        await this.presetButton(name).click();

        await expect(this.presetButton(name)).toHaveAttribute('aria-pressed', 'true');

    }

    kpiCard(label: string): Locator {

        return this.page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)} `) });

    }

    async kpiNumber(label: string): Promise<number> {

        const text = normalizeText(await this.kpiCard(label).innerText());

        return parseFloat(text.slice(label.length).replace(/[^\d.\-]/g, ''));

    }

    async mainText(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    // "Total Projects 5 Active 5 On Hold 0 Completed 0"
    async getProjectTotals(): Promise<{ total: number; active: number; onHold: number; completed: number }> {

        const text = await this.mainText();

        const match = text.match(/Total Projects (\d+) Active (\d+) On Hold (\d+) Completed (\d+)/i);

        if (!match) {
            throw new Error('Project totals were not found on the Project Manager dashboard');
        }

        return { total: Number(match[1]), active: Number(match[2]), onHold: Number(match[3]), completed: Number(match[4]) };

    }

    // "Showing 1 to 5 of 8 employees" -> 8
    async totalFrom(pagination: Locator): Promise<number> {

        const text = normalizeText(await pagination.innerText());

        return Number(text.match(/of (\d+)/)![1]);

    }

}
