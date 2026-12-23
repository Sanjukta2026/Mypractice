
import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';

export type UtilizationSummary = {
    averagePercent: number;
    approvedHours: number;
    availableHours: number;
    workingDays: number;
    loggedDays: number;
    productiveHours: number;
    benchHours: number;
};

export type DailyRow = {
    day: string;
    availableHours: number;
    approvedHours: number;
    percent: number;
};

export class MyUtilizationPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly periodLabel: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.periodLabel = page.getByText(/Only APPROVED hours count/i);
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.heading).toHaveText('My Utilization');

        await expect(this.main).toContainText('Period Summary', { ignoreCase: true });

    }

    rangeButton(name: string): Locator {

        return this.page.getByRole('button', { name, exact: true });

    }

    // The range buttons do not expose a selected state, so we wait for the period label and for the numbers to settle
    async selectRange(name: string, start: Date, end: Date) {

        await this.rangeButton(name).click();

        await expect(this.periodLabel).toContainText(this.periodPattern(start, end));

        await expect.poll(async () => {

            const first = await this.mainText();

            await this.page.waitForTimeout(400);

            return first === await this.mainText();

        }).toBe(true);

    }

    async mainText(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    async getSummary(): Promise<UtilizationSummary> {

        const text = await this.mainText();

        // Top cards: "100% Average utilization 3/20 days logged 24.0h Productive hours 100% of hours 0.0h Bench hours"
        const top = text.match(/(\d+)% Average utilization (\d+)\/(\d+) days logged ([\d.]+)h Productive hours \d+% of hours ([\d.]+)h Bench hours/i);

        // Period summary: "Average utilization 100% Approved hours 24.0h Available hours 24.0h Working days 20d Logged days 3d"
        const summary = text.match(/Average utilization (\d+)% Approved hours ([\d.]+)h Available hours ([\d.]+)h Working days (\d+)d Logged days (\d+)d/i);

        if (!top || !summary) {
            throw new Error('Utilization summary numbers were not found on My Utilization');
        }

        return {
            averagePercent: Number(summary[1]),
            approvedHours: Number(summary[2]),
            availableHours: Number(summary[3]),
            workingDays: Number(summary[4]),
            loggedDays: Number(summary[5]),
            productiveHours: Number(top[4]),
            benchHours: Number(top[5]),
        };

    }

    // "Tue 8 Dec 8.0h 8.0h 100%" for each day in the daily history
    async getDailyRows(): Promise<DailyRow[]> {

        const text = await this.mainText();

        const history = text.match(/Daily History Date Available Approved Utilization (.*?) Healthy \(/i)?.[1] ?? '';

        const rows: DailyRow[] = [];

        for (const match of history.matchAll(/([A-Za-z]{3} \d{1,2} [A-Za-z]+) ([\d.]+)h ([\d.]+)h (\d+)%/g)) {

            rows.push({
                day: match[1],
                availableHours: Number(match[2]),
                approvedHours: Number(match[3]),
                percent: Number(match[4]),
            });

        }

        return rows;

    }

    // "15 Nov – 13 Dec" shown next to "Only APPROVED hours count"
    async periodText(): Promise<string> {

        return normalizeText(await this.periodLabel.innerText());

    }

    periodPattern(start: Date, end: Date): RegExp {

        return new RegExp(`${escapeRegExp(String(start.getDate()))} [A-Za-z]+ – ${escapeRegExp(String(end.getDate()))} [A-Za-z]+`);

    }

}
