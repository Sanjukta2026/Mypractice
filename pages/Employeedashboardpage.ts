
import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';

export type MonthOverview = {
    percent: number;
    complete: number;
    total: number;
    working: number;
    approved: number;
    pending: number;
    rejected: number;
    missed: number;
    holiday: number;
    noEntry: number;
    upcoming: number;
};

export type CalendarDay = { day: number; month: string; weekday: string; status: string };

export class EmployeeDashboardPage {

    readonly page: Page;
    readonly greeting: Locator;
    readonly main: Locator;
    readonly monthLabel: Locator;
    readonly previousMonthButton: Locator;
    readonly nextMonthButton: Locator;
    readonly missedSubmissionLinks: Locator;
    readonly submitNow: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.greeting = page.locator('main h1').first();

        this.monthLabel = page.getByText(
            /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/
        );

        this.previousMonthButton = page.getByRole('button', { name: 'Previous', exact: true });

        this.nextMonthButton = page.getByRole('button', { name: 'Next', exact: true });

        this.missedSubmissionLinks = page.getByRole('link', { name: 'Submit →' });

        this.submitNow = page.getByRole('link', { name: /submit now/i })
            .or(page.getByRole('button', { name: /submit now/i }));
    }

    // The dashboard shows "Loading..." while the data is fetched
    async waitForLoaded() {

        await expect(this.page.getByRole('status').filter({ hasText: /Loading/ })).toHaveCount(0, { timeout: 60000 });

        await expect(this.greeting).toBeVisible();

    }

    kpiCard(name: string): Locator {

        return this.page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) });

    }

    async mainText(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    // Reads the "Month Overview" numbers, for example "57% 4 / 7 days complete 20 working days ..."
    async getMonthOverview(): Promise<MonthOverview> {

        const text = await this.mainText();

        const match = text.match(
            /(\d+)% (\d+) \/ (\d+) days? complete (\d+) working days? this month Approved (\d+) days? Pending (\d+) days? Rejected (\d+) days? Missed (\d+) days? Holiday (\d+) days? No entry (\d+) days? Upcoming (\d+) days?/i
        );

        if (!match) {
            throw new Error('Month Overview numbers were not found on the Employee dashboard');
        }

        const [percent, complete, total, working, approved, pending, rejected, missed, holiday, noEntry, upcoming] =
            match.slice(1).map(Number);

        return { percent, complete, total, working, approved, pending, rejected, missed, holiday, noEntry, upcoming };

    }

    // Every day of the monthly calendar. The app labels each day, for example "Tue 1 Dec - Missed".
    // The status is simplified to: Approved, Pending, Rejected, Missed, Holiday, Weekend, No entry or Upcoming.
    async getCalendarDays(): Promise<CalendarDay[]> {

        // The label is the tooltip (title) of each day
        const labels = await this.page.locator('[title], [aria-label]').evaluateAll(elements =>
            elements.map(element => (element.getAttribute('aria-label') || element.getAttribute('title')) as string)
        );

        return labels
            .map(label => label.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2}) ([A-Z][a-z]{2}) - (.+)$/))
            .filter((match): match is RegExpMatchArray => match !== null)
            .map(match => ({
                weekday: match[1],
                day: Number(match[2]),
                month: match[3],
                status: simplifyStatus(match[4])
            }));

    }

    // The "Submit →" links under Missed Submissions point to /eod/submit?date=2026-12-01
    async getMissedSubmissionDates(): Promise<string[]> {

        const links = await this.missedSubmissionLinks.evaluateAll(anchors =>
            anchors.map(anchor => anchor.getAttribute('href') as string)
        );

        return links.map(link => link.match(/date=(\d{4}-\d{2}-\d{2})/)![1]);

    }

    // Holiday Calendar widget: "Holiday Calendar - 2026 3 Rest Day Thu 03-12-2026 Sync Rest Day Fri 04-12-2026 ..."
    async getHolidays(): Promise<{ name: string; date: string }[]> {

        const section = (await this.mainText()).match(/Holiday Calendar - \d{4} \d+ (.*?) Weekends are shown/i);

        if (!section) {
            throw new Error('Holiday Calendar was not found on the Employee dashboard');
        }

        return [...section[1].matchAll(/(.+?) (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{2}-\d{2}-\d{4})/g)]
            .map(match => ({ name: match[1].trim(), date: match[2] }));

    }

}

function simplifyStatus(label: string): string {

    if (label.startsWith('Approved')) return 'Approved';
    if (label.startsWith('Submitted')) return 'Pending';
    if (label.startsWith('Holiday')) return 'Holiday';
    if (label === 'Future') return 'Upcoming';

    return label;

}
