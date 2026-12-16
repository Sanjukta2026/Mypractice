
import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText, countsByName } from '../utils/Textutil';

export class AdminDashboardPage {

    readonly page: Page;
    readonly greeting: Locator;
    readonly main: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.greeting = page.locator('main h1').first();
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.greeting).toBeVisible();

    }

    kpiCard(label: string): Locator {

        return this.page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)} \\d+$`) });

    }

    async kpiValue(label: string): Promise<number> {

        const text = normalizeText(await this.kpiCard(label).innerText());

        return Number(text.match(/(\d+)$/)![1]);

    }

    groupTab(name: string): Locator {

        return this.page.getByRole('tab', { name });

    }

    async selectGroup(name: string) {

        await this.groupTab(name).click();

        await expect(this.groupTab(name)).toHaveAttribute('aria-selected', 'true');

    }

    async mainText(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    // "Total users 22 Employee 17 Project Manager 3 ..." -> total and the list of counts
    async getBreakdown(): Promise<{ total: number; counts: number[] }> {

        const text = await this.mainText();

        // Case matters here: the chart says "Total users", the card at the top says "Total Users"
        const match = text.match(/Total users (\d+) (.*?) EOD Submitted Today/);

        if (!match) {
            throw new Error('Users breakdown was not found on the Admin dashboard');
        }

        return { total: Number(match[1]), counts: (match[2].match(/\d+/g) ?? []).map(Number) };

    }

    // "0 of 21 Submitted 0 Pending 21"
    async getEodToday(): Promise<{ submitted: number; expected: number; pending: number }> {

        const text = await this.mainText();

        const match = text.match(/(\d+) of (\d+) Submitted (\d+) Pending (\d+)/i);

        if (!match) {
            throw new Error('EOD Submitted Today numbers were not found on the Admin dashboard');
        }

        return { submitted: Number(match[1]), expected: Number(match[2]), pending: Number(match[4]) };

    }

    // "Total users 21 Quality Assurance 7 Engineering 5 Unassigned 9" -> total and a count for each name
    async getBreakdownByName(): Promise<{ total: number; byName: Record<string, number> }> {

        const text = await this.mainText();

        const match = text.match(/Total users (\d+) (.*?) EOD Submitted Today/);

        if (!match) {
            throw new Error('Users breakdown was not found on the Admin dashboard');
        }

        return { total: Number(match[1]), byName: countsByName(match[2]) };

    }

    // A number on the dashboard that is not a button, for example "New Joiners (7 days) 5"
    async statValue(label: string): Promise<number> {

        const match = (await this.mainText()).match(new RegExp(`${escapeRegExp(label)} (\\d+)`));

        if (!match) {
            throw new Error(`${label} was not found on the Admin dashboard`);
        }

        return Number(match[1]);

    }

    // "5% done"
    async getEodTodayPercent(): Promise<number> {

        const match = (await this.mainText()).match(/(\d+)% done/i);

        if (!match) {
            throw new Error('EOD Submitted Today percentage was not found on the Admin dashboard');
        }

        return Number(match[1]);

    }

}
