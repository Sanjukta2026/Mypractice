import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { waitForStableText } from '../utils/Pageutil';

export type AuditStats = {
    total: number;
    create: number;
    update: number;
    delete: number;
    activate: number;
    deactivate: number;
    other: number;
};

export type AuditRow = {
    timestampText: string;
    timestamp: Date;
    actor: string;
    actorRole: string;
    action: string;
    entity: string;
    entityId: string;
    details: string;
};

export type AuditFilter = {
    entity?: string;
    action?: string;
    actor?: string;
    range?: string;
    // Days of the current month, for the custom range
    fromDay?: number;
    toDay?: number;
};

// "21-12-2026, 7:07 PM" -> Date
export function parseAuditTimestamp(text: string): Date {

    const [, day, month, year, hours, minutes, period] = text.match(/^(\d{2})-(\d{2})-(\d{4}), (\d{1,2}):(\d{2}) (AM|PM)$/)!;

    return new Date(Number(year), Number(month) - 1, Number(day), (Number(hours) % 12) + (period === 'PM' ? 12 : 0), Number(minutes));

}

// Admin > Audit Log (/admin/audit)
export class AuditLogPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly entityFilter: Locator;
    readonly actionFilter: Locator;
    readonly rangeFilter: Locator;
    readonly actorFilter: Locator;
    readonly dates: Locator;
    readonly applyButton: Locator;
    readonly clearButton: Locator;
    readonly timestampHeader: Locator;
    readonly nextPage: Locator;
    readonly previousPage: Locator;
    readonly rows: Locator;
    readonly pagination: Locator;
    readonly emptyMessage: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        // The filters are plain selects without a label: they are found by one of their options
        this.entityFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'All Entities' }) });

        this.actionFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'All Actions' }) });

        this.rangeFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'All time' }) });

        this.actorFilter = this.main.getByPlaceholder('Enter user name');

        // The From and To dates of the custom range
        this.dates = this.main.getByPlaceholder('Select date');

        this.applyButton = this.main.getByRole('button', { name: 'Apply Filters' });

        this.clearButton = this.main.getByRole('button', { name: 'Clear Filters' });

        this.timestampHeader = this.main.getByRole('button', { name: 'TIMESTAMP' });

        this.nextPage = this.main.getByRole('button', { name: 'Next page' });

        this.previousPage = this.main.getByRole('button', { name: 'Previous page' });

        this.rows = this.main.locator('tbody tr');

        this.pagination = this.main.getByText(/^Showing \d+ to \d+ of \d+ logs$/);

        this.emptyMessage = this.main.getByText('No audit events match your filters.');
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('Audit Log', { timeout: 60000 });

        await expect(this.pagination.or(this.emptyMessage)).toBeVisible({ timeout: 60000 });

        await this.settle();

    }

    async settle() {

        // The cards are gone while the logs load, and the old rows stay until the new ones arrive
        await expect(this.main).toContainText(/Total Logs/i, { timeout: 60000 });

        await waitForStableText(this.main);

    }

    async text(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    // The cards above the filters follow the filters
    async stats(): Promise<AuditStats> {

        const match = (await this.text()).match(/Total Logs (\d+) Create (\d+) Update (\d+) Delete (\d+) Activate (\d+) Deactivate (\d+) Other (\d+)/i)!;

        const [total, create, update, remove, activate, deactivate, other] = match.slice(1).map(Number);

        return { total, create, update, delete: remove, activate, deactivate, other };

    }

    // "Showing 1 to 8 of 279 logs" -> 279. A result that fits on one page has no such line: its rows are counted. Nothing found -> 0
    async total(): Promise<number> {

        const text = await this.text();

        const footer = text.match(/Showing \d+ to \d+ of (\d+) logs/);

        return footer ? Number(footer[1]) : (await this.entries()).length;

    }

    // "Showing 9 to 16 of 279 logs" -> { from: 9, to: 16 }
    async shown(): Promise<{ from: number; to: number }> {

        const match = (await this.text()).match(/Showing (\d+) to (\d+) of \d+ logs/);

        if (match) return { from: Number(match[1]), to: Number(match[2]) };

        const count = (await this.entries()).length;

        return { from: count ? 1 : 0, to: count };

    }

    async columns(): Promise<string[]> {

        return (await this.main.locator('th').allInnerTexts()).map(normalizeText).filter(Boolean);

    }

    // The rows of the page that is open
    async entries(): Promise<AuditRow[]> {

        const cells = await this.rows.evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => ({
            text: (td as HTMLElement).innerText.trim(),
            title: td.querySelector('[title]')?.getAttribute('title') ?? ''
        }))));

        // The empty result is one row with a message
        return cells.filter(row => row.length >= 6).map(row => {

            const [, actor, actorRole] = row[1].text.split('\n').map(part => part.trim());

            return {
                timestampText: row[0].text,
                timestamp: parseAuditTimestamp(row[0].text),
                actor,
                actorRole,
                action: normalizeText(row[2].text),
                entity: normalizeText(row[3].text),
                entityId: normalizeText(row[4].text),
                details: normalizeText(row[5].title || row[5].text)
            };

        });

    }

    // Every row of every page of the current result
    async allEntries(): Promise<AuditRow[]> {

        const all: AuditRow[] = [];

        for (let guard = 0; guard < 100; guard++) {

            all.push(...await this.entries());

            if (!await this.nextPage.isEnabled()) break;

            const before = (await this.shown()).from;

            await this.nextPage.click();

            await expect.poll(async () => (await this.shown()).from).not.toBe(before);

        }

        return all;

    }

    // Sets the filters and applies them. Anything not given is left as it is
    async filter(filter: AuditFilter) {

        if (filter.entity) await this.entityFilter.selectOption({ label: filter.entity });

        if (filter.action) await this.actionFilter.selectOption({ label: filter.action });

        if (filter.actor !== undefined) await this.actorFilter.fill(filter.actor);

        if (filter.range) await this.rangeFilter.selectOption({ label: filter.range });

        if (filter.fromDay) await this.pickDate(0, filter.fromDay);

        if (filter.toDay) await this.pickDate(1, filter.toDay);

        await this.applyButton.click();

        await this.settle();

    }

    // The date picker opens on the current month
    async pickDate(index: number, day: number) {

        await this.main.getByRole('button', { name: 'Open date picker' }).nth(index).click();

        await this.page.getByRole('button', { name: String(day), exact: true }).click();

    }

    async clear() {

        await this.clearButton.click();

        await this.settle();

    }

    async filterValues(): Promise<{ entity: string; action: string; actor: string; range: string }> {

        const selected = (select: Locator) => select.evaluate(element => (element as HTMLSelectElement).selectedOptions[0].text);

        return {
            entity: await selected(this.entityFilter),
            action: await selected(this.actionFilter),
            actor: await this.actorFilter.inputValue(),
            range: await selected(this.rangeFilter)
        };

    }

}
