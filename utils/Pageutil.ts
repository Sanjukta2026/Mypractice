import { Page, Locator, expect } from '@playwright/test';
import { normalizeText } from './Textutil';

// Waits until what `read` returns is the same twice in a row: the pages fill their cards, tables and suggestion lists in after they open
export async function waitUntilStable(read: () => Promise<unknown>, pauseMs = 500) {

    await expect.poll(async () => {

        const first = JSON.stringify(await read());

        await new Promise(resolve => setTimeout(resolve, pauseMs));

        return first === JSON.stringify(await read());

    }, { timeout: 45000 }).toBe(true);

}

// Waits until the text of a block stops changing
export async function waitForStableText(locator: Locator, pauseMs = 500) {

    await waitUntilStable(async () => normalizeText(await locator.innerText()), pauseMs);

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

// Opens an address and tries again when the browser lost the network for a moment (net::ERR_NETWORK_CHANGED, ERR_CONNECTION_RESET and similar)
export async function gotoWithRetry(page: import('@playwright/test').Page, url: string, attempts = 3) {

    for (let attempt = 1; ; attempt++) {

        try {

            return await page.goto(url);

        } catch (error) {

            if (attempt >= attempts || !/net::ERR_/.test(String(error))) throw error;

            // Pause before the next try: a growing delay, not a wait for something on the page
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt));

        }

    }

}

// Drops whoever is signed in without the app's own Sign out: a user who still has to change the password has no account menu to sign out with
export async function dropSession(page: import('@playwright/test').Page) {

    await page.context().clearCookies();

    await page.goto('/login');

    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });

    // A signed-in app moves away from /login before the session is cleared: the form shows on the next visit
    await gotoWithRetry(page, '/login');

}
