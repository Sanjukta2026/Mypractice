
import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText, countsByName } from '../utils/Textutil';

export class ExecutiveDashboardPage {

    readonly page: Page;
    readonly greeting: Locator;
    readonly main: Locator;
    readonly rangeGroup: Locator;
    readonly nextActivityPage: Locator;
    readonly previousActivityPage: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.greeting = page.locator('main h1').first();

        this.rangeGroup = page.getByRole('group', { name: 'Date range' });

        // Other tables of the page have pagers too: take the one next to "Showing 1 to 5 of 10 events"
        const activityPager = page.getByText(/^Showing \d+ to \d+ of \d+ events$/).locator('xpath=ancestor::*[.//button[@aria-label="Next page"]][1]');

        this.nextActivityPage = activityPager.getByRole('button', { name: 'Next page' });

        this.previousActivityPage = activityPager.getByRole('button', { name: 'Previous page' });
    }

    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.greeting).toBeVisible();

        // The panels are drawn one after another: wait for the first and the last ones
        await expect(this.panelHeading('Workforce: Users by Role')).toBeVisible({ timeout: 60000 });
        await expect(this.panelHeading('Project Portfolio')).toBeVisible({ timeout: 60000 });

    }

    kpiCard(label: string): Locator {

        return this.page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)} `) });

    }

    // Number shown on a KPI card, for example "EOD Compliance 8.8%" -> 8.8
    async kpiNumber(label: string): Promise<number> {

        const text = normalizeText(await this.kpiCard(label).innerText());

        return parseFloat(text.slice(label.length).replace(/[^\d.\-]/g, ''));

    }

    rangeButton(name: string): Locator {

        return this.rangeGroup.getByRole('button', { name, exact: true });

    }

    async selectRange(name: string) {

        await this.rangeButton(name).click();

        await expect(this.rangeButton(name)).toHaveAttribute('aria-pressed', 'true');

    }

    panelHeading(name: string): Locator {

        return this.page.getByRole('heading', { name, exact: true });

    }

    async mainText(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    // "Workforce: Users by Role Employee 17 Project Manager 3 ..." -> a count for each role
    async getRoleCounts(): Promise<Record<string, number>> {

        const text = await this.mainText();

        const match = text.match(/Workforce: Users by Role (.*?) Active vs Inactive Users/);

        if (!match) {
            throw new Error('Workforce chart was not found on the Executive dashboard');
        }

        return countsByName(match[1]);

    }

    // "22 Total Active 21 (95%) Inactive 1 (5%)"
    async getActiveInactive(): Promise<{ total: number; active: number; inactive: number }> {

        const match = (await this.mainText()).match(/(\d+) Total Active (\d+) \(\d+%\) Inactive (\d+)/i);

        if (!match) {
            throw new Error('Active vs Inactive chart was not found on the Executive dashboard');
        }

        return { total: Number(match[1]), active: Number(match[2]), inactive: Number(match[3]) };

    }

    // "7 Projects Active 7 (100%) On Hold 0 (0%) Completed 0 (0%) Inactive 0 (0%)"
    async getPortfolio(): Promise<Record<string, number>> {

        const match = (await this.mainText())
            .match(/(\d+) Projects Active (\d+) \(\d+%\) On Hold (\d+) \(\d+%\) Completed (\d+) \(\d+%\) Inactive (\d+)/i);

        if (!match) {
            throw new Error('Project Portfolio was not found on the Executive dashboard');
        }

        return {
            Total: Number(match[1]),
            Active: Number(match[2]),
            'On Hold': Number(match[3]),
            Completed: Number(match[4]),
            Inactive: Number(match[5])
        };

    }

    // "EOD compliance is 20.2% for the selected period, with 134 missing submission(s) out of 168 expected"
    async getComplianceInsight(): Promise<{ percent: number; missing: number; expected: number }> {

        const match = (await this.mainText())
            .match(/EOD compliance is ([\d.]+)% for the selected period, with (\d+) missing submission\(s\) out of (\d+) expected/i);

        if (!match) {
            throw new Error('EOD compliance insight was not found on the Executive dashboard');
        }

        return { percent: Number(match[1]), missing: Number(match[2]), expected: Number(match[3]) };

    }


    // "Resource Allocation Overview 9 Allocated resources 7 No active allocation BY PROJECT NForce Sync 4 resources ..."
    async getAllocation(): Promise<{ allocated: number; unallocated: number; byProject: Record<string, number> }> {

        const text = await this.mainText();

        const match = text.match(/Resource Allocation Overview (\d+) Allocated resources (\d+) No active allocation BY PROJECT (.*?) Highest Utilized Resources/i);

        if (!match) {
            throw new Error('Resource Allocation Overview was not found on the Executive dashboard');
        }

        const byProject: Record<string, number> = {};

        for (const item of match[3].matchAll(/(.+?) (\d+) resources?(?= |$)/g)) {
            byProject[item[1].trim()] = Number(item[2]);
        }

        return { allocated: Number(match[1]), unallocated: Number(match[2]), byProject };

    }

    // The utilization percentages of the "Highest Utilized" and "Lowest Utilized" resource lists, in the order shown
    async getUtilizedLists(): Promise<{ highest: number[]; lowest: number[] }> {

        const match = (await this.mainText()).match(/Highest Utilized Resources (.*?) Lowest Utilized Resources (.*?) Projects Requiring Attention/i);

        if (!match) {
            throw new Error('Highest and Lowest Utilized Resources were not found on the Executive dashboard');
        }

        const percents = (text: string) => [...text.matchAll(/([\d.]+)%/g)].map(item => Number(item[1]));

        return { highest: percents(match[1]), lowest: percents(match[2]) };

    }

    // Rows of "Projects Requiring Attention": project, metric and reason
    async getAttentionRows(): Promise<{ project: string; metric: string; reason: string }[]> {

        const table = this.page.getByRole('table').filter({ hasText: 'REASON' });

        const rows = await table.locator('tbody tr').evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.replace(/\s+/g, ' ').trim()))
        );

        return rows.map(cells => ({ project: cells[0], metric: cells[3], reason: cells[4] }));

    }

    // The sentences under "Executive Insights"
    async getInsights(): Promise<string> {

        const match = (await this.mainText()).match(/Executive Insights (.*?) Recent Activity/i);

        if (!match) {
            throw new Error('Executive Insights were not found on the Executive dashboard');
        }

        return match[1];

    }

    // "Showing 1 to 5 of 10 events"
    async getActivityPage(): Promise<{ from: number; to: number; total: number }> {

        const text = normalizeText(await this.main.getByText(/^Showing \d+ to \d+ of \d+ events$/).innerText());

        const match = text.match(/Showing (\d+) to (\d+) of (\d+)/)!;

        return { from: Number(match[1]), to: Number(match[2]), total: Number(match[3]) };

    }

}
