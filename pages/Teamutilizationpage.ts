import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { textLines, waitForStableText, initialsOf } from '../utils/Pageutil';
import { dayLabel } from '../utils/Dateutil';

export type TeamMember = {
    name: string;
    project: string;
    percent: number | null;
    hours: string | null;
    status: string;
};

export type MemberDetails = {
    name: string;
    todayPercent: number;
    approved: number;
    available: number;
    remaining: number;
    workingDays: number;
    loggedDays: number;
    role: string;
};

// Team Lead > Team Utilization (/team/utilization)
export class TeamUtilizationPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly dateButton: Locator;
    readonly projectFilter: Locator;
    readonly statusFilter: Locator;
    readonly sortSelect: Locator;
    readonly search: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.dateButton = this.main.getByRole('button', { name: /\d{4}$/ }).first();

        // The filters are plain selects without a label: they are found by one of their options
        this.projectFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'All my projects' }) });

        this.statusFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'Status: All' }) });

        this.sortSelect = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'Sort by: Name (A-Z)' }) });

        this.search = page.getByPlaceholder('Search employee...');
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('Team Utilization', { timeout: 60000 });

        await expect(this.main).toContainText('Team Members (', { timeout: 60000 });

        await waitForStableText(this.main);

    }

    async text(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    async settle() {

        await waitForStableText(this.main);

    }

    async teamAverage(): Promise<number> {

        return parseFloat((await this.text()).match(/TEAM AVG UTILIZATION (\d+(?:\.\d+)?)%/)![1]);

    }

    // "APPROVED / AVAILABLE 0.00h/ 16h"
    async approvedAndAvailable(): Promise<{ approved: number; available: number }> {

        const match = (await this.text()).match(/APPROVED \/ AVAILABLE ([\d.]+)h\s*\/\s*([\d.]+)h/)!;

        return { approved: parseFloat(match[1]), available: parseFloat(match[2]) };

    }

    // "Team Members (2)"
    async memberCount(): Promise<number> {

        return Number((await this.text()).match(/Team Members \((\d+)\)/)![1]);

    }

    // "Showing 1 to 2 of 2 members" -> 2
    async total(): Promise<number> {

        return Number((await this.text()).match(/Showing \d+ to \d+ of (\d+) members?|Showing 0 of (0) members?/)?.slice(1).find(Boolean) ?? 0);

    }

    async emptyMessage(): Promise<boolean> {

        return /No (team )?members|No results|No employees/i.test(await this.text());

    }

    // The list of members: initials, name, project, utilization, hours and status, one line each
    async members(): Promise<TeamMember[]> {

        const lines = await textLines(this.main);

        const start = lines.findIndex(line => line === 'STATUS') + 1;
        const end = lines.findIndex(line => line.startsWith('Showing '));

        const members: TeamMember[] = [];

        for (let index = start; index < end; index++) {

            // A member starts with the avatar initials followed by the name they belong to
            if (index + 1 < end && /^[A-Z]{1,2}$/.test(lines[index]) && initialsOf(lines[index + 1]) === lines[index]) {

                let next = index + 2;

                while (next < end && !(/^[A-Z]{1,2}$/.test(lines[next]) && next + 1 < end && initialsOf(lines[next + 1]) === lines[next])) next++;

                const block = lines.slice(index + 2, next);

                members.push({
                    name: lines[index + 1],
                    project: block.find(line => line.includes(' — ')) ?? '',
                    percent: parseFloat(block.find(line => /^\d+(\.\d+)?%$/.test(line)) ?? 'NaN') || 0,
                    hours: block.find(line => /^[\d.]+h\s*\/\s*[\d.]+h$/.test(line)) ?? null,
                    status: block[block.length - 1]
                });

                index = next - 1;

            }

        }

        return members;

    }

    async memberNames(): Promise<string[]> {

        return (await this.members()).map(member => member.name);

    }

    async selectMember(name: string) {

        await this.main.getByText(name, { exact: true }).first().click();

    }

    // The panel below the list: "JV J Vyshnavi Rao ... Today's Utilization 0% Approved 0h / Available 8h ... Remaining Hours 8h ..."
    async details(): Promise<MemberDetails> {

        // The panel is drawn piece by piece: it is read again until every number is there
        let result: MemberDetails | undefined;

        await expect.poll(async () => {

            try {
                result = await this.readDetails();
                return true;
            } catch {
                return false;
            }

        }, { timeout: 20000, message: 'The details of the member are complete' }).toBe(true);

        return result!;

    }

    private async readDetails(): Promise<MemberDetails> {

        const text = await this.text();

        const panel = text.slice(text.search(/Showing \d+ to \d+ of \d+ members?/));

        const number = (pattern: RegExp) => parseFloat(panel.match(pattern)![1]);

        return {
            name: panel.match(/members? (?:\d+ )?[A-Z]{1,2} (.+?) (?:[A-Z\-]+ — |No EOD|Approved|Pending|Missing)/)?.[1] ?? '',
            todayPercent: number(/Today's Utilization (\d+(?:\.\d+)?)%/),
            approved: number(/Approved Hours ([\d.]+)h/),
            available: number(/Available Hours ([\d.]+)h/),
            remaining: number(/Remaining Hours ([\d.]+)h/),
            workingDays: number(/Working Days (\d+)d/),
            loggedDays: number(/Logged Days (\d+)d/),
            role: panel.match(/Role (.+?) Logged Days/)![1]
        };

    }

    async trendDays(): Promise<string[]> {

        return (await textLines(this.main)).filter(line => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+ \w{3}$/.test(line));

    }

    // The date button reads "Mon, 21 Dec 2026"
    static dateLabel(date: Date): string {

        const [weekday, day, month] = dayLabel(date).split(' ');

        return `${weekday}, ${day} ${month} ${date.getFullYear()}`;

    }

    async chooseDate(option: 'Today' | 'Yesterday') {

        await this.dateButton.click();

        await this.page.getByRole('button', { name: option, exact: true }).click();

    }

}
