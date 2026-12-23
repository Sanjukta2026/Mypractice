import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from '../utils/Textutil';
import { waitForStableText } from '../utils/Pageutil';

// EOD Inbox of the reviewer (clarification threads of the direct reports) and of the employee (clarifications asked by the reviewer)
export class EodInboxPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly replyBox: Locator;
    readonly sendReply: Locator;
    readonly statusChip: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.replyBox = page.getByPlaceholder('Type your message...');

        this.sendReply = page.getByRole('button', { name: 'Send Reply' });

        // The chip of the open thread. Its accessible name is "Status"
        this.statusChip = page.getByRole('button', { name: 'Status', exact: true });
    }

    async waitForLoaded() {

        await expect(this.page.getByText(/^Loading/).first()).toHaveCount(0, { timeout: 60000 });

        await expect(this.heading).toHaveText('EOD Inbox');

        await expect(this.filterTab('All')).toBeVisible();

        // The list is drawn after the tabs: it is read once it stopped changing
        await waitForStableText(this.page.locator('main'));

    }

    filterTab(name: string): Locator {

        return this.main.getByRole('button', { name: new RegExp(`^${name} \\(\\d+\\)$`) });

    }

    // "Needs Response (1)" -> 1
    async count(name: string): Promise<number> {

        const text = normalizeText(await this.filterTab(name).innerText());

        return Number(text.match(/\((\d+)\)$/)?.[1] ?? 0);

    }

    // Opens the thread of the entry of that day, for example "14-12-2026"
    async openThread(entryDate: string) {

        await this.main.getByText(entryDate).first().click();

        await expect(this.page.getByText('Conversation', { exact: true })).toBeVisible();

    }

    // The status of the thread of that day in the list: Needs Response, Acknowledged or Resolved
    async rowStatus(entryDate: string): Promise<string> {

        const text = normalizeText(await this.main.innerText());

        return text.match(new RegExp(`${entryDate}.*?(Needs Response|Acknowledged|Resolved)`))?.[1] ?? '';

    }

    async reply(message: string) {

        await this.replyBox.fill(message);

        await this.sendReply.click();

        // The box empties when the message is sent, and the message is in the conversation
        await expect(this.replyBox).toHaveValue('');

        await expect(this.page.getByText(message, { exact: true }).first()).toBeVisible();

    }

    // Acknowledged and Resolved are set from the status chip. Resolving asks to confirm because it cannot be undone
    async setStatus(status: 'Acknowledged' | 'Resolved') {

        await this.statusChip.click();

        // The option is the one inside the open menu, not the filter tab of the same name
        await this.page.getByText(status, { exact: true }).last().click();

        if (status === 'Resolved') {

            await this.page.getByRole('button', { name: 'Yes, Resolve' }).click();

            // A resolved thread can no longer be changed, so the status chip is gone
            await expect(this.statusChip).toHaveCount(0);

            return;

        }

        await expect(this.statusChip).toHaveText(status);

    }

}
