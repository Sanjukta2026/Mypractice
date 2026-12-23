import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';
import { waitUntilStable } from '../utils/Pageutil';

export type ApprovalCard = {
    employee: string;
    employeeId: string;
    project: string | null;
    // yyyy-mm-dd, the entry date of the card
    date: string;
    loggedHours: number;
    taskHours: number;
    escalated: boolean;
    escalatedTo: string | null;
    teamLead: string | null;
    // Minutes since the entry was submitted, from "Submitted 6d ago". null when the card shows a date instead
    submittedAge: number | null;
    decided: boolean;
    rejectionReason: string | null;
    text: string;
};

// The three approval pages (team Approvals, Pending Approvals of direct reports, Escalated Approvals) share one layout:
// title, Pending / Approved / Rejected tabs, filters, sort, a list of cards with a Review button, and pagination
export class ApprovalsPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly subtitle: Locator;
    readonly tabs: Locator;
    readonly searchBox: Locator;
    readonly sort: Locator;
    readonly reviewButtons: Locator;
    readonly popup: Locator;
    readonly nextPage: Locator;
    readonly previousPage: Locator;
    readonly dialog: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.subtitle = page.locator('main h1').first().locator('xpath=following-sibling::*[1]');

        this.tabs = page.locator('main').getByRole('tab');

        this.searchBox = page.getByPlaceholder(/Search employee/);

        this.sort = page.locator('main select').first();

        this.reviewButtons = page.locator('main').getByRole('button', { name: /^Review/ });

        this.popup = page.locator('.nf-r-popover');

        this.nextPage = page.locator('main').getByRole('button', { name: /next/i });

        this.previousPage = page.locator('main').getByRole('button', { name: /prev/i });

        this.dialog = page.getByRole('dialog');
    }

    async waitForLoaded() {

        await expect(this.page.getByText(/^Loading/).first()).toHaveCount(0, { timeout: 60000 });

        await expect(this.tabs.first()).toBeVisible({ timeout: 60000 });

        // The list is either filled or shows its empty state
        await expect(this.reviewButtons.first().or(this.page.getByText(/^(No (pending|approved|rejected) entries|You're all caught up)/))).toBeVisible({ timeout: 60000 });

        // The tasks of the cards load after the cards
        await this.settle();

    }

    tab(name: string): Locator {

        return this.main.getByRole('tab', { name: new RegExp(`^${name}`) });

    }

    // "Pending11" -> 11. The counts of the tabs fill in after the list, so this waits until the number stops changing
    async tabCount(name: string): Promise<number> {

        const read = async () => Number(normalizeText(await this.tab(name).innerText()).match(/(\d+)$/)?.[1] ?? 0);

        await waitUntilStable(read, 600);

        return read();

    }

    async openTab(name: string) {

        await this.tab(name).click();

        await expect(this.tab(name)).toHaveAttribute('aria-selected', 'true');

        await this.settle();

    }

    // Waits until the list stops changing
    async settle() {

        await waitUntilStable(() => this.listSignature(), 400);

    }

    async listSignature(): Promise<string> {

        return normalizeText(await this.main.innerText());

    }

    pagination(): Locator {

        return this.main.getByText(/^Showing \d+ to \d+ of \d+ (pieces|entries)$|^Showing 0 of 0/);

    }

    // "Showing 1 to 10 of 11 pieces" -> { from: 1, to: 10, total: 11 }.
    // The footer is only shown when there is more than one page, so without it everything is on the page
    async getPagination(): Promise<{ from: number; to: number; total: number }> {

        if (await this.pagination().count() === 0) {

            const shown = await this.reviewButtons.count();

            return { from: shown > 0 ? 1 : 0, to: shown, total: shown };

        }

        const text = normalizeText(await this.pagination().first().innerText());

        const match = text.match(/Showing (\d+) to (\d+) of (\d+)/);

        return match ? { from: Number(match[1]), to: Number(match[2]), total: Number(match[3]) } : { from: 0, to: 0, total: 0 };

    }

    // Entries of the cards on the current page
    async getCards(projectOptions: string[] = []): Promise<ApprovalCard[]> {

        // The card is the closest block around the Review button that holds the employee id and the hours logged
        const raw = await this.reviewButtons.evaluateAll(buttons => buttons.map(button => {

            let card = button.parentElement as HTMLElement;

            while (card.parentElement && !(/NF-\d+/.test(card.innerText) && /logged/.test(card.innerText))) {
                card = card.parentElement;
            }

            return { lines: card.innerText.split('\n').map(line => line.trim()).filter(line => line !== '') };

        }));

        // The cards start with the initials of the employee, then the name and the employee id
        return raw.map(card => this.parseCard(card.lines[1] ?? '', card.lines, projectOptions));

    }

    parseCard(employee: string, lines: string[], projectOptions: string[]): ApprovalCard {

        const text = lines.join(' | ');

        const dateLine = lines.find(line => /^\d{2}-\d{2}-\d{4}$|^\d{1,2}\/\d{1,2}\/\d{4}$/.test(line)) ?? '';

        const logged = text.match(/(\d+(?:\.\d+)?)h(?: (\d+)m)? logged/);

        const escalatedTo = text.match(/Escalated to (.+?) after \d+h/)?.[1] ?? null;

        return {
            employee,
            employeeId: text.match(/NF-\d+/)?.[0] ?? '',
            project: lines.find(line => projectOptions.includes(line)) ?? null,
            date: this.toIsoDate(dateLine),
            loggedHours: logged ? parseFloat(logged[1]) + Number(logged[2] ?? 0) / 60 : 0,
            taskHours: lines.filter(line => /^\d+(\.\d+)?h$/.test(line)).reduce((sum, line) => sum + parseFloat(line), 0),
            escalated: /Escalated/.test(text),
            escalatedTo,
            teamLead: text.match(/Lead: (.+?)(?: \||$)/)?.[1] ?? null,
            submittedAge: this.parseAge(text),
            decided: /Decided\b/.test(text),
            rejectionReason: text.match(/Rejection reason: (.+?)(?: \||$)/)?.[1] ?? null,
            text,
        };

    }

    // "Submitted just now", "Submitted 5m ago", "Submitted 23h ago", "Submitted 6d ago"
    parseAge(text: string): number | null {

        if (/Submitted just now/.test(text)) {
            return 0;
        }

        const match = text.match(/Submitted (\d+)([mhd]) ago/);

        return match ? Number(match[1]) * { m: 1, h: 60, d: 1440 }[match[2] as 'm' | 'h' | 'd'] : null;

    }

    // "15-12-2026" (day first) and "12/3/2026" (month first) are both used by the app
    toIsoDate(value: string): string {

        let match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);

        if (match) {
            return `${match[3]}-${match[2]}-${match[1]}`;
        }

        match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

        if (match) {
            return `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`;
        }

        return '';

    }

    // Reads the cards of every page of the current tab and filters
    async collectCards(projectOptions: string[] = []): Promise<ApprovalCard[]> {

        const cards: ApprovalCard[] = [];

        for (let pageNumber = 0; pageNumber < 50; pageNumber++) {

            const current = await this.getCards(projectOptions);

            cards.push(...current);

            if (await this.nextPage.count() === 0 || await this.nextPage.first().isDisabled() || current.length === 0) {
                break;
            }

            const firstText = current[0].text;

            await this.nextPage.first().click();

            await expect.poll(async () => (await this.getCards(projectOptions))[0]?.text).not.toBe(firstText);

        }

        // Reading does not move the list: it is left on the page it was opened on, where a test goes on with the cards it has just read
        await this.goToFirstPage(projectOptions);

        return cards;

    }

    async goToFirstPage(projectOptions: string[] = []) {

        for (let step = 0; step < 50; step++) {

            if (await this.previousPage.count() === 0 || await this.previousPage.first().isDisabled()) {
                return;
            }

            const firstText = (await this.getCards(projectOptions))[0]?.text;

            await this.previousPage.first().click();

            await expect.poll(async () => (await this.getCards(projectOptions))[0]?.text).not.toBe(firstText);

        }

    }

    filterButton(name: string): Locator {

        // With a selection the button shows the number of selected options, for example "Employee (1)"
        return this.main.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}( \\(\\d+\\))?$`) });

    }

    // The names offered by a filter dropdown
    async filterOptions(name: string): Promise<string[]> {

        await this.filterButton(name).click();

        await expect(this.popup).toBeVisible();

        const options = (await this.popup.locator('label').allInnerTexts()).map(option => option.trim());

        await this.closePopup(name);

        await this.settle();

        return options;

    }

    async selectFilterOption(name: string, option: string) {

        await this.filterButton(name).click();

        await this.popup.locator('label').filter({ hasText: option }).locator('input').check();

        await this.closePopup(name);

        await this.settle();

    }

    async clearFilterOption(name: string, option: string) {

        await this.filterButton(name).click();

        await this.popup.locator('label').filter({ hasText: option }).locator('input').uncheck();

        await this.closePopup(name);

        await this.settle();

    }

    async clearAllFilters() {

        await this.main.getByRole('button', { name: 'Clear all filters' }).click();

        await this.settle();

    }

    // The popup closes with Escape, with a click on the button that opened it, or with a click outside it. Which of them the page honours depends on the
    // page and on the length of the list, so they are tried one after the other until the popup is gone
    async closePopup(filterName?: string) {

        let attempt = 0;

        await expect(async () => {

            if (await this.popup.count() > 0) {

                const way = attempt++ % 3;

                if (way === 0) await this.page.keyboard.press('Escape');
                // The popover covers the page: a normal click would be refused, so this fallback has to be forced
                else if (way === 1 && filterName) await this.filterButton(filterName).click({ force: true }); // eslint-disable-line playwright/no-force-option
                else await this.heading.click({ force: true, position: { x: 1, y: 1 } }); // eslint-disable-line playwright/no-force-option

            }

            await expect(this.popup).toHaveCount(0, { timeout: 2000 });

        }).toPass({ timeout: 20000 });

    }

    async search(text: string) {

        await this.searchBox.fill(text);

        await this.settle();

    }

    async sortBy(label: string) {

        await this.sort.selectOption({ label });

        await this.settle();

    }

    // The date picker button shows the selected range, for example "Yesterday, 16 Dec 2026" or "10 Dec 2026"
    dateButton(): Locator {

        return this.main.locator('button').filter({ hasText: /^(All dates|Today|Yesterday|\d{1,2} [A-Za-z]{3} \d{4})/ }).first();

    }

    // Opens the Review dialog of the card at the given position on the page
    async openReview(index = 0) {

        await this.reviewButtons.nth(index).click();

        await expect(this.dialog).toBeVisible();

    }

    async closeDialog() {

        await this.page.keyboard.press('Escape');

        await expect(this.dialog).toHaveCount(0);

    }

    // Opens a tab and checks that it shows its entries (the count of the tab matches the pagination) or its empty state
    async expectTabContent(name: string, emptyMessage: string): Promise<number> {

        await this.openTab(name);

        const count = await this.tabCount(name);

        if (count === 0) {

            await expect(this.page.getByText(emptyMessage)).toBeVisible();
            await expect(this.reviewButtons).toHaveCount(0);

        } else {

            await expect(this.reviewButtons.first()).toBeVisible();

            expect((await this.getPagination()).total).toBe(count);

        }

        return count;

    }

    // The position of the card that holds the text on the current page, or -1
    async cardIndexWith(text: string, projectOptions: string[] = []): Promise<number> {

        return (await this.getCards(projectOptions)).findIndex(card => card.text.includes(text));

    }

    // Opens the review of the card that holds the text. It fails when there is no such card, so a wrong entry is never decided
    async reviewEntry(text: string, projectOptions: string[] = []) {

        const index = await this.cardIndexWith(text, projectOptions);

        expect(index, `Card with "${text}" on the current page`).toBeGreaterThanOrEqual(0);

        await this.openReview(index);

    }

    actionButton(name: string): Locator {

        return this.dialog.getByRole('button', { name, exact: true });

    }

    // Opens the review of the card with the text and approves it
    async approveEntry(text: string) {

        await this.reviewEntry(text);

        await this.actionButton('Approve').click();

        await expect(this.page.getByText('Approved.', { exact: true }).first()).toBeVisible();

        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    // Opens the review of the card with the text and rejects it with the reason
    async rejectEntry(text: string, reason: string) {

        await this.reviewEntry(text);

        await this.actionButton('Reject').click();

        await this.rejectionReason().fill(reason);

        await this.actionButton('Confirm Reject').click();

        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    rejectionReason(): Locator {

        return this.dialog.getByPlaceholder(/Explain why this submission is being rejected/);

    }

}
