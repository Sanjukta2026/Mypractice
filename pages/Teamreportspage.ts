import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { textLines, waitForStableText, initialsOf } from '../utils/Pageutil';

export type ReportMember = {
    name: string;
    subtitle: string;
    entries: number;
    hours: number;
};

export type MissingRow = {
    name: string;
    project: string;
    missing: string;
    status: string;
};

// Team Lead > Reports (/team/reports): "EOD by employee" and "Missing EOD"
export class TeamReportsPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly clearFilters: Locator;
    readonly fromDate: Locator;
    readonly toDate: Locator;
    readonly clientFilter: Locator;
    readonly projectFilter: Locator;
    readonly employeeSearch: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.clearFilters = page.getByRole('button', { name: 'Clear filters' });

        this.fromDate = this.main.getByPlaceholder('Select date').first();

        this.toDate = this.main.getByPlaceholder('Select date').nth(1);

        this.clientFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'All clients' }) });

        this.projectFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: /All projects|Select a Client first/ }) });

        this.employeeSearch = page.getByPlaceholder('Name or ID');
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('Reports', { timeout: 60000 });

        await expect(this.main).toContainText(/how do you want to look at eods/i, { timeout: 60000 });

        await waitForStableText(this.main);

    }

    async text(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    async settle() {

        // The employee list is loaded again after a filter or a search
        await expect(this.main.getByText(/Loading employees/)).toHaveCount(0, { timeout: 60000 });

        await waitForStableText(this.main);

    }

    button(name: string): Locator {

        return this.main.getByRole('button', { name, exact: true });

    }

    async openTab(name: 'EOD by employee' | 'Missing EOD') {

        await this.button(name).click();

        await this.settle();

    }

    async choosePreset(name: string) {

        await this.button(name).click();

        await this.settle();

    }

    async range(): Promise<{ from: string; to: string }> {

        return { from: await this.fromDate.inputValue(), to: await this.toDate.inputValue() };

    }

    // "Employees 2 Approved EOD entries 5 Approved hours 56.00 Avg hrs / employee 28.00"
    async summary(): Promise<{ employees: number; entries: number; hours: number; average: number }> {

        await expect.poll(async () => /Employees (\d+) Approved EOD entries (\d+) Approved hours ([\d.]+) Avg hrs \/ employee ([\d.]+)/.test(await this.text()), { message: 'The summary is shown' }).toBe(true);

        const match = (await this.text()).match(/Employees (\d+) Approved EOD entries (\d+) Approved hours ([\d.]+) Avg hrs \/ employee ([\d.]+)/)!;

        return { employees: Number(match[1]), entries: Number(match[2]), hours: parseFloat(match[3]), average: parseFloat(match[4]) };

    }

    // The "Team members" list: initials, name, subtitle, entries and hours, one line each
    async members(): Promise<ReportMember[]> {

        const lines = await textLines(this.main);

        const start = lines.findIndex(line => line === 'Team members') + 2;

        const members: ReportMember[] = [];

        for (let index = start; index + 4 < lines.length; index += 5) {

            const [initials, name, subtitle, entries, hours] = lines.slice(index, index + 5);

            if (initials !== initialsOf(name) || !/^\d+$/.test(entries) || !/^[\d.]+$/.test(hours)) break;

            members.push({ name, subtitle, entries: Number(entries), hours: parseFloat(hours) });

        }

        return members;

    }

    // After a person is picked, the panel below the list shows their own totals: "ENTRIES 4 DAYS LOGGED 4 TOTAL HRS 48"
    async personTotals(): Promise<{ entries: number; days: number; hours: number }> {

        const match = (await this.text()).match(/ENTRIES (\d+) DAYS? LOGGED (\d+) TOTAL HRS ([\d.]+)/)!;

        return { entries: Number(match[1]), days: Number(match[2]), hours: parseFloat(match[3]) };

    }

    async selectedPerson(): Promise<string> {

        const lines = await textLines(this.main);

        const index = lines.findIndex(line => line === 'Download');

        return lines[index - 2] ?? '';

    }

    // The Missing EOD tab: "2 employees · 17 missing days in range"
    async missingHeadline(): Promise<{ employees: number; days: number }> {

        const match = (await this.text()).match(/(\d+) employees? · (\d+) missing days? in range/)!;

        return { employees: Number(match[1]), days: Number(match[2]) };

    }

    async missingCards(): Promise<{ gaps: number; days: number; atRisk: number; missing: number }> {

        // The cards are drawn a moment after the tab opens
        await expect.poll(async () => /Employees with gaps (\d+) Missing EOD days (\d+) At risk (\d+) Missing (\d+)/i.test(await this.text()), { message: 'The Missing EOD cards are shown' }).toBe(true);

        const match = (await this.text()).match(/Employees with gaps (\d+) Missing EOD days (\d+) At risk (\d+) Missing (\d+)/i)!;

        return { gaps: Number(match[1]), days: Number(match[2]), atRisk: Number(match[3]), missing: Number(match[4]) };

    }

    // Rows: initials, name, subtitle, project, "10/13 (77%)", status, then the Gaps and Remind buttons
    async missingRows(): Promise<MissingRow[]> {

        const lines = await textLines(this.main);

        const rows: MissingRow[] = [];

        for (let index = 0; index + 5 < lines.length; index++) {

            if (/^[A-Z]{1,2}$/.test(lines[index]) && initialsOf(lines[index + 1]) === lines[index] && /^\d+\/\d+ \(\d+%\)$/.test(lines[index + 4])) {

                rows.push({ name: lines[index + 1], project: lines[index + 3], missing: lines[index + 4], status: lines[index + 5] });

            }

        }

        return rows;

    }

}
