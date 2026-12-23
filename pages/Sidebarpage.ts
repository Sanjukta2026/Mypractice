
import { Page, Locator } from '@playwright/test';

export class SidebarPage {

    readonly page: Page;
    readonly sidebar: Locator;
    readonly openNavigationButton: Locator;
    readonly closeNavigationButton: Locator;

    constructor(page: Page) {

        this.page = page;

        this.sidebar = page.getByRole('complementary', { name: 'Main navigation' });

        this.openNavigationButton = page.getByRole('button', { name: 'Open navigation' });

        this.closeNavigationButton = page.getByRole('button', { name: 'Close navigation' });
    }

    // Links are found by URL because some labels (Blockers, Reports, EOD Inbox) appear twice
    linkByPath(path: string): Locator {

        return this.sidebar.locator(`a[href="${path}"]`).first();

    }

    groupButton(groupName: string): Locator {

        return this.sidebar.getByRole('button', { name: new RegExp(`^(Collapse|Expand) ${groupName}$`) });

    }

    // Unique list of URLs shown in the sidebar (sorted)
    async getLinkPaths(): Promise<string[]> {

        const hrefs = await this.sidebar.locator('a[href]').evaluateAll(
            links => links.map(link => link.getAttribute('href') as string)
        );

        return [...new Set(hrefs)].sort();

    }

    async clickLink(path: string) {

        await this.linkByPath(path).click();

    }

    async clickLogo() {

        await this.sidebar.getByRole('link', { name: 'Go to dashboard' }).click();

    }

    async collapseGroup(groupName: string) {

        await this.sidebar.getByRole('button', { name: `Collapse ${groupName}` }).click();

    }

    async expandGroup(groupName: string) {

        await this.sidebar.getByRole('button', { name: `Expand ${groupName}` }).click();

    }

}
