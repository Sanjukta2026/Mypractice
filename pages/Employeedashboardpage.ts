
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

export type RecentEntry = { day: number; month: string; status: string; hours: number };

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

    // The past working days of the month that have no entry (weekends, holidays and today are not), newest first, as yyyy-mm-dd
    // The test employees log these days instead of today: what they leave behind then stays out of the figures of today
    async openWorkdays(): Promise<string[]> {

        const now = new Date();

        return (await this.getCalendarDays())
            .filter(day => day.status === 'No entry' && day.day < now.getDate())
            .sort((first, second) => second.day - first.day)
            .map(day => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`);

    }

    // The newest of them. Null when there is none
    async latestOpenWorkday(): Promise<string | null> {

        return (await this.openWorkdays())[0] ?? null;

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


    // "TODAY'S EOD STATUS Not Submitted SUBMITTED AT Not yet Submit Now This week approved 0.0h Month avg utilization 100%"
    async getSummary(): Promise<{ status: string; weekApproved: number; monthUtilization: string }> {

        const match = (await this.mainText())
            .match(/TODAY'S EOD STATUS (.+?) SUBMITTED AT .+? This week approved ([\d.]+)h Month avg utilization (\d+%|N\/A)/i);

        if (!match) {
            throw new Error("Today's EOD status was not found on the Employee dashboard");
        }

        return { status: match[1], weekApproved: Number(match[2]), monthUtilization: match[3] };

    }

    // "WEEKLY UTILIZATION Full report N/A Approved 0.0h Available 0.0h MONTHLY UTILIZATION Full report 100% Approved 24.0h Available 24.0h"
    async getUtilization(): Promise<{
        week: { percent: string; approved: number; available: number };
        month: { percent: string; approved: number; available: number };
    }> {

        const match = (await this.mainText()).match(
            /WEEKLY UTILIZATION Full report (\d+%|N\/A) Approved ([\d.]+)h Available ([\d.]+)h MONTHLY UTILIZATION Full report (\d+%|N\/A) Approved ([\d.]+)h Available ([\d.]+)h/i
        );

        if (!match) {
            throw new Error('Weekly and monthly utilization were not found on the Employee dashboard');
        }

        return {
            week: { percent: match[1], approved: Number(match[2]), available: Number(match[3]) },
            month: { percent: match[4], approved: Number(match[5]), available: Number(match[6]) }
        };

    }

    // "WEEKLY TREND 30 Nov 100% 7 Dec 100% 14 Dec N/A RECENT ENTRIES" -> [{ week: '30 Nov', percent: '100%' }, ...]
    async getWeeklyTrend(): Promise<{ week: string; percent: string }[]> {

        const match = (await this.mainText()).match(/WEEKLY TREND (.*?) RECENT ENTRIES/i);

        if (!match) {
            throw new Error('Weekly trend was not found on the Employee dashboard');
        }

        return [...match[1].matchAll(/(\d{1,2} [A-Za-z]{3}) (\d+%|N\/A)/g)].map(item => ({ week: item[1], percent: item[2] }));

    }

    // The "View all" of the Recent Entries section: other widgets (Blockers, for example) have a "View all" of their own, so it is the first one after the heading
    get recentEntriesViewAll(): Locator {

        return this.main.getByText(/^Recent Entries$/i).first().locator('xpath=following::*[self::a or self::button][normalize-space()="View all"][1]');

    }

    // "RECENT ENTRIES View all TUE 15 Dec APPROVED N/A 0.0h THU 10 Dec PENDING 0.0h ..."
    async getRecentEntries(): Promise<RecentEntry[]> {

        const match = (await this.mainText()).match(/RECENT ENTRIES View all (.*)$/i);

        if (!match) {
            throw new Error('Recent Entries were not found on the Employee dashboard');
        }

        return [...match[1].matchAll(/(?:MON|TUE|WED|THU|FRI|SAT|SUN) (\d{1,2}) ([A-Za-z]{3}) ([A-Z]+) (?:(?:\d+%|N\/A) )?([\d.]+)h/gi)]
            .map(item => ({ day: Number(item[1]), month: item[2], status: item[3].toUpperCase(), hours: Number(item[4]) }));

    }

}

function simplifyStatus(label: string): string {

    if (label.startsWith('Approved')) return 'Approved';
    if (label.startsWith('Rejected')) return 'Rejected';
    if (label.startsWith('Submitted')) return 'Pending';
    if (label.startsWith('Holiday')) return 'Holiday';
    if (label === 'Future') return 'Upcoming';

    return label;

}
