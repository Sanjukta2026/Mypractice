import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';

export class UserManagementPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly pagination: Locator;
    readonly clearFilters: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.pagination = page.getByText(/^Showing \d+ to \d+ of \d+ users?$/);

        this.clearFilters = page.getByRole('button', { name: 'Clear filters' });
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText('User Management', { timeout: 60000 });

        await expect(this.pagination).toBeVisible({ timeout: 60000 });

    }

    // The filter buttons are called "Role", "Department", "Location" and "Status".
    // Once a value is picked the button reads "Role: Admin".
    filterButton(name: string): Locator {

        return this.main.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}\\b`) }).first();

    }

    // Option names can carry a count, for example "Active (21)"
    private option(name: string): Locator {

        return this.page.getByRole('option', { name: new RegExp(`^${escapeRegExp(name)}(\\s|$)`) });

    }

    async choose(filterName: string, optionName: string) {

        await this.filterButton(filterName).click();

        await this.option(optionName).click();

    }

    // "Showing 1 to 11 of 22 users" -> 22
    async total(): Promise<number> {

        const text = normalizeText(await this.pagination.innerText());

        return Number(text.match(/of (\d+) users?/)![1]);

    }

    // Opens the Status filter and reads "All (22)", "Active (21)", "Inactive (1)"
    async statusCounts(): Promise<Record<string, number>> {

        await this.filterButton('Status').click();

        const options = await this.page.getByRole('option').allInnerTexts();

        await this.page.keyboard.press('Escape');

        const counts: Record<string, number> = {};

        for (const option of options) {

            const match = normalizeText(option).match(/^(.+?) \((\d+)\)$/);

            if (match) {
                counts[match[1]] = Number(match[2]);
            }
        }

        return counts;

    }

    async clear() {

        if (await this.clearFilters.isVisible()) {
            await this.clearFilters.click();
        }

    }

    // ---- Adding, changing and removing a user (used by the audit log tests) ----

    get addUserButton(): Locator {

        return this.main.getByRole('button', { name: 'Add User' });

    }

    get listFilter(): Locator {

        return this.main.getByPlaceholder('Filter this list…');

    }

    // The form shows in front of the page and is not a dialog, so its fields are found by placeholder
    async createUser(user: { name: string; email: string; employeeId: string; manager: string }): Promise<{ temporaryPassword: string }> {

        const field = (placeholder: string) => this.page.locator('select').filter({ has: this.page.locator('option', { hasText: placeholder }) });

        await this.addUserButton.click();

        await this.page.getByPlaceholder('Enter name').fill(user.name);
        await this.page.getByPlaceholder('Enter email').fill(user.email);

        await field('Select role').selectOption({ label: 'Employee' });

        await this.page.getByPlaceholder('20240040').fill(user.employeeId);

        // The joining date is picked from the calendar of the current month
        await this.page.getByRole('button', { name: 'Open date picker' }).last().click();
        await this.page.getByRole('button', { name: '1', exact: true }).click();

        await field('Select employment type').selectOption({ index: 1 });
        await field('Select work mode').selectOption({ index: 1 });
        await field('Select gender').selectOption({ index: 1 });
        await field('Select department').selectOption({ index: 1 });
        await field('Select designation').selectOption({ index: 1 });
        await field('Select shift').selectOption({ index: 2 });
        await field('Select location').selectOption({ index: 1 });

        // The reporting manager is required, although the field says optional
        const manager = this.page.getByPlaceholder(/reporting manager/i);

        await manager.click();
        await manager.fill(user.manager);
        await this.page.getByText(user.manager).last().click();

        await this.page.getByRole('button', { name: 'Create User' }).click();

        await expect(this.page.getByText(`User ${user.name} created successfully`)).toBeVisible();

        // Two panels show the temporary password of the new user, one after the other, and cover the page until they are closed
        await expect(this.page.getByText('Account created successfully')).toBeVisible();

        // The first panel shows the password of the new user once
        const temporaryPassword = (await this.page.locator('code').first().innerText()).trim();

        await this.page.getByRole('button', { name: 'Done', exact: true }).click();

        await expect(this.dialog).toContainText('Share this temporary password');

        await this.dialog.getByRole('button', { name: 'Done', exact: true }).click();

        await expect(this.dialog).toHaveCount(0);

        return { temporaryPassword };

    }

    async findUser(name: string) {

        await this.listFilter.fill(name);

    }

    // The row of a user in the list (after findUser)
    row(name: string): Locator {

        return this.main.locator('tbody tr').filter({ hasText: name });

    }

    actionsButton(name: string): Locator {

        return this.page.getByRole('button', { name: `Actions for ${name}`, exact: true });

    }

    async chooseAction(name: string, action: 'Edit' | 'Reset Password' | 'Activate' | 'Deactivate' | 'Delete') {

        await this.actionsButton(name).click();

        await this.page.getByRole('menuitem', { name: action, exact: true }).click();

    }

    get dialog(): Locator {

        return this.page.getByRole('dialog');

    }

    async rename(name: string, newName: string) {

        await this.chooseAction(name, 'Edit');

        await this.dialog.getByRole('textbox').first().fill(newName);

        await this.dialog.getByRole('button', { name: 'Save Changes' }).click();

        await expect(this.page.getByText('User updated successfully')).toBeVisible();

    }

    async deactivate(name: string) {

        await this.chooseAction(name, 'Deactivate');

        await this.dialog.getByRole('button', { name: 'Deactivate', exact: true }).click();

        await expect(this.page.getByText('User deactivated successfully')).toBeVisible();

    }

    async activate(name: string) {

        await this.chooseAction(name, 'Activate');

        await this.dialog.getByRole('button', { name: 'Reactivate', exact: true }).click();

        await expect(this.page.getByText('User reactivated successfully')).toBeVisible();

    }

    // Generates a temporary password and closes the dialog that shows it
    async resetPassword(name: string): Promise<{ temporaryPassword: string }> {

        await this.chooseAction(name, 'Reset Password');

        await this.dialog.getByRole('button', { name: 'Generate Temp Password' }).click();

        await expect(this.dialog).toContainText('Share this temporary password');

        // The password is the one line of the dialog that is a single word of some length
        const lines = (await this.dialog.innerText()).split('\n').map(line => line.trim());

        const temporaryPassword = lines.find(line => /^\S{8,}$/.test(line)) ?? '';

        await this.dialog.getByRole('button', { name: 'Done' }).click();

        return { temporaryPassword };

    }

    // A permanent delete: the email of the user has to be typed to confirm
    async deleteUser(name: string, email: string) {

        await this.chooseAction(name, 'Delete');

        await this.dialog.getByRole('textbox').fill(email);

        await this.dialog.getByRole('button', { name: 'Delete Permanently' }).click();

        await expect(this.page.getByText(`${name} deleted`)).toBeVisible();

    }


    // The employee ids of the users who have the Employee role, from every page of the list
    async employeeIdsWithEmployeeRole(): Promise<Set<string>> {

        await this.choose('Role', 'Employee');

        const ids = new Set<string>();
        const nextPage = this.page.getByRole('button', { name: 'Next page' });
        const start = async () => Number(normalizeText(await this.pagination.innerText()).match(/Showing (\d+)/)![1]);

        for (let guard = 0; guard < 50; guard++) {

            for (const text of await this.main.locator('tbody tr').allInnerTexts()) {

                const id = text.match(/NF-\d+/)?.[0];

                if (id) ids.add(id);

            }

            if (await nextPage.count() === 0 || !await nextPage.isEnabled()) break;

            const before = await start();

            await nextPage.click();

            await expect.poll(start).toBeGreaterThan(before);

        }

        return ids;

    }

}
