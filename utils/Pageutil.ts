import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from './Textutil';

// Waits until the text of a block stops changing: the pages fill their cards and tables in after they open
export async function waitForStableText(locator: Locator, pauseMs = 500) {

    await expect.poll(async () => {

        const first = normalizeText(await locator.innerText());

        await new Promise(resolve => setTimeout(resolve, pauseMs));

        return first === normalizeText(await locator.innerText());

    }, { timeout: 45000 }).toBe(true);

}

// The visible text of a block as trimmed, non-empty lines
export async function textLines(locator: Locator): Promise<string[]> {

    return (await locator.innerText()).split('\n').map(line => line.trim()).filter(Boolean);

}

// The round avatar in front of a name shows its initials: "Employee User" -> "EU"
export function initialsOf(name: string): string {

    return name.split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();

}

// The number on the Pending tab of an Approvals page, once it has stopped changing
export async function pendingTabCount(page: Page): Promise<number> {

    const tab = page.getByRole('tab', { name: /^Pending/ });

    await expect(tab).toBeVisible({ timeout: 60000 });

    let last = -1;

    await expect.poll(async () => {

        const count = Number(normalizeText(await tab.innerText()).match(/(\d+)$/)?.[1] ?? 0);

        const same = count === last;

        last = count;

        return same;

    }, { timeout: 45000 }).toBe(true);

    return last;

}
