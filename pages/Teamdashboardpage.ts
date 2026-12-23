import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';
import { textLines, waitForStableText, initialsOf } from '../utils/Pageutil';

export type TeamStatusRow = {
    name: string;
    employeeId: string;
    projects: string;
    status: string;
};

export type StatusDistribution = {
    total: number;
    approved: number;
    pending: number;
    missing: number;
    onLeave: number;
};

export type UtilizationOverview = {
    average: number;
    under: number;
    optimal: number;
    over: number;
};

// Team Lead > Team Dashboard (/team/dashboard)
export class TeamDashboardPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly dateButton: Locator;
    readonly reviewApprovals: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        // The date range button reads "Today, 21 Dec 2026"
        this.dateButton = this.main.getByRole('button', { name: /\d{4}$/ }).first();

        this.reviewApprovals = this.main.getByRole('button', { name: /^Review approvals \(\d+\)$/ });
    }

    async waitForLoaded() {

        await expect(this.heading).toContainText('Team Lead');

        await expect(this.main).toContainText('Utilization Overview');

        await waitForStableText(this.main);

    }

    async text(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    // The KPI cards are buttons whose name is the label followed by the figures, for example "Pending Approval 0 +0 vs yesterday"
    kpiCard(label: string): Locator {

        return this.main.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)}\\b`) });

    }

    async kpiText(label: string): Promise<string> {

        return normalizeText(await this.kpiCard(label).innerText());

    }

    async teamUtilization(): Promise<number> {

        return parseFloat((await this.kpiText('Team Utilization')).match(/(\d+(?:\.\d+)?)%/)![1]);

    }

    // "Submitted Today 0/2 2 missing"
    async submittedToday(): Promise<{ submitted: number; total: number; missing: number }> {

        const match = (await this.kpiText('Submitted Today')).match(/(\d+)\/(\d+)\s+(\d+) missing/)!;

        return { submitted: Number(match[1]), total: Number(match[2]), missing: Number(match[3]) };

    }

    async pendingApproval(): Promise<number> {

        return Number((await this.kpiText('Pending Approval')).match(/Pending Approval (\d+)/)![1]);

    }

    async openBlockers(): Promise<number> {

        return Number((await this.kpiText('Open Blockers')).match(/Open Blockers (\d+)/)![1]);

    }

    // The Over-allocated card is not clickable, so it is read from the page text
    async overAllocated(): Promise<number> {

        return Number((await this.text()).match(/Over-allocated (\d+)/)![1]);

    }

    // The "Team Status" list: initials, name, employee id, projects and status, one line each
    async teamStatusRows(): Promise<TeamStatusRow[]> {

        const lines = await textLines(this.main);

        const start = lines.indexOf('STATUS', lines.findIndex(line => /^employees$/i.test(line))) + 1;
        const end = lines.findIndex(line => line === 'Blockers Needing Response');

        const rows: TeamStatusRow[] = [];

        for (let index = start; index + 4 < end + 1 && index < end; index += 5) {

            const [initials, name, employeeId, projects, status] = lines.slice(index, index + 5);

            expect(initials, `Avatar of ${name}`).toBe(initialsOf(name));

            rows.push({ name, employeeId, projects, status });

        }

        return rows;

    }

    async statusDistribution(): Promise<StatusDistribution> {

        const match = (await this.text()).match(/Status Distribution .+? (\d+) Total Approved (\d+) \(\d+%\) Pending Approval (\d+) \(\d+%\) Missing (\d+) \(\d+%\) On Leave (\d+)/)!;

        return { total: Number(match[1]), approved: Number(match[2]), pending: Number(match[3]), missing: Number(match[4]), onLeave: Number(match[5]) };

    }

    async utilizationOverview(): Promise<UtilizationOverview> {

        const match = (await this.text()).match(/Utilization Overview .+? (\d+(?:\.\d+)?)% Avg Utilization Underutilized \(<60%\) (\d+) Optimal \(60% – 100%\) (\d+) Overutilized \(>100%\) (\d+)/)!;

        return { average: parseFloat(match[1]), under: Number(match[2]), optimal: Number(match[3]), over: Number(match[4]) };

    }

    // The chart axis shows the last seven days, ending today
    async trendDays(): Promise<string[]> {

        return (await textLines(this.main)).filter(line => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(line));

    }

    async chooseDate(option: 'Today' | 'Yesterday') {

        await this.dateButton.click();

        await this.page.getByRole('button', { name: option, exact: true }).click();

    }

}
