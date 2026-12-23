import { Page, Locator, expect } from '@playwright/test';
import { escapeRegExp, normalizeText } from '../utils/Textutil';
import { waitForStableText } from '../utils/Pageutil';
import orgData from '../test-data/orgmastersdata.json';

export type Master = (typeof orgData.masters)[number];

export type MasterRow = { name: string; status: string; employees: number | null };

export type CategoryRow = { name: string; scope: string; productive: string; status: string };

export type CategoryScope = 'Employee' | 'Daily Log' | 'Bench Log';

// "Department \"{name}\" added" from the templates of the test data
export const message = (template: string, values: { singular?: string; name?: string } = {}) =>
    template
        .replace('{singular}', values.singular ?? '')
        .replace('{singularLower}', (values.singular ?? '').toLowerCase())
        .replace('{name}', values.name ?? '');

export class OrgMastersPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly tablist: Locator;
    readonly rows: Locator;
    readonly footer: Locator;
    readonly entriesLabel: Locator;
    readonly nextPage: Locator;
    readonly previousPage: Locator;
    readonly dialog: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.locator('main h1').first();

        this.tablist = page.getByRole('tablist');

        this.rows = this.main.locator('tbody tr');

        // "Showing 1 to 10 of 11 entries" / "Showing 1 to 11 of 42 categories"
        this.footer = this.main.getByText(/^Showing \d+ to \d+ of \d+ (entries|entry|categories|category)$/);

        // "6 entries" above the list of a master
        this.entriesLabel = this.main.getByText(/^\d+ (entries|entry)$/);

        this.nextPage = this.main.getByRole('button', { name: 'Next page' });

        this.previousPage = this.main.getByRole('button', { name: 'Previous page' });

        this.dialog = page.getByRole('dialog');
    }

    async waitForLoaded() {

        await expect(this.heading).toHaveText(orgData.heading, { timeout: 60000 });

        await expect(this.tablist).toBeVisible();

        await expect(this.rows.first()).toBeVisible({ timeout: 60000 });

    }

    tab(name: string): Locator {

        return this.tablist.getByRole('tab', { name, exact: true });

    }

    async openTab(name: string) {

        await this.tab(name).click();

        await expect(this.tab(name)).toHaveAttribute('aria-selected', 'true');

        await expect(this.rows.first()).toBeVisible({ timeout: 30000 });

        await waitForStableText(this.main);

    }

    toast(text: string): Locator {

        // The wording of the toasts differs in case between the masters ("Project type" / "Department")
        return this.page.getByText(new RegExp(`^${escapeRegExp(text)}$`, 'i')).first();

    }

    // ---------- The list of a master (Departments, Designations, Locations, Project Types) ----------

    addButton(master: Master): Locator {

        return this.main.getByRole('button', { name: `Add ${master.singular}`, exact: true });

    }

    async openMaster(master: Master) {

        await this.openTab(master.tab);

        // The columns of the tab are the sign that its list, not the one of the tab before, is shown
        await expect(this.main.getByRole('columnheader').first()).toHaveText(new RegExp(`^${escapeRegExp(master.columns[0])}$`, 'i'));

    }

    async columns(): Promise<string[]> {

        return (await this.main.getByRole('columnheader').allInnerTexts()).map(text => text.trim());

    }

    async entriesCount(): Promise<number> {

        return Number(normalizeText(await this.entriesLabel.innerText()).match(/^\d+/)![0]);

    }

    // "Showing 1 to 10 of 11 entries" -> { from: 1, to: 10, total: 11 }
    async shown(): Promise<{ from: number; to: number; total: number }> {

        // A list that fits on one page (a scope of the categories) has no footer
        if (await this.footer.count() === 0) {

            const count = (await this.cells()).length;

            return { from: 1, to: count, total: count };

        }

        const match = normalizeText(await this.footer.innerText()).match(/Showing (\d+) to (\d+) of (\d+)/)!;

        return { from: Number(match[1]), to: Number(match[2]), total: Number(match[3]) };

    }

    // The cells of every row of the current page. The last page is padded with empty rows to keep the table height: they are no values
    private async cells(): Promise<string[][]> {

        const rows = await this.rows.evaluateAll(trs => trs.map(tr => Array.from(tr.querySelectorAll('td')).map(td => (td as HTMLElement).innerText.trim())));

        return rows.filter(cells => cells.length > 1 && cells[0] !== '');

    }

    async pageRows(master: Master): Promise<MasterRow[]> {

        const hasEmployees = master.columns.includes('EMPLOYEES');

        return (await this.cells()).map(cells => ({
            name: cells[0],
            status: cells[1],
            employees: hasEmployees ? Number(cells[2]) : null,
        }));

    }

    async firstPage() {

        while (await this.previousPage.count() > 0 && await this.previousPage.isEnabled()) {

            const before = (await this.shown()).from;

            await this.previousPage.click();

            await expect.poll(async () => (await this.shown()).from).toBeLessThan(before);

        }

    }

    // Walks through the pages with `read` and leaves the list on its first page
    private async everyPage<T>(read: () => Promise<T[]>): Promise<T[]> {

        await this.firstPage();

        const all: T[] = [];

        for (let guard = 0; guard < 50; guard++) {

            all.push(...await read());

            if (await this.nextPage.count() === 0 || !await this.nextPage.isEnabled()) break;

            const before = (await this.shown()).from;

            await this.nextPage.click();

            await expect.poll(async () => (await this.shown()).from).toBeGreaterThan(before);

        }

        await this.firstPage();

        return all;

    }

    async allRows(master: Master): Promise<MasterRow[]> {

        return this.everyPage(() => this.pageRows(master));

    }

    // The row of a value, on whichever page it is (the list is left on that page)
    async findRow(name: string): Promise<Locator> {

        await this.firstPage();

        const row = this.rows.filter({ has: this.page.getByRole('cell', { name, exact: true }) });

        for (let guard = 0; guard < 50; guard++) {

            if (await row.count() > 0) return row.first();

            if (await this.nextPage.count() === 0 || !await this.nextPage.isEnabled()) break;

            const before = (await this.shown()).from;

            await this.nextPage.click();

            await expect.poll(async () => (await this.shown()).from).toBeGreaterThan(before);

        }

        return row.first();

    }

    async has(name: string): Promise<boolean> {

        return await (await this.findRow(name)).count() > 0;

    }

    // ---------- Actions on the value of a master ----------

    async openAdd(master: Master) {

        await this.addButton(master).click();

        await expect(this.dialog).toBeVisible();

        await expect(this.dialog).toContainText(`Add ${master.singular}`);

    }

    get dialogName(): Locator { return this.dialog.getByRole('textbox').first(); }

    get dialogAdd(): Locator { return this.dialog.getByRole('button', { name: 'Add', exact: true }); }

    get dialogCancel(): Locator { return this.dialog.getByRole('button', { name: 'Cancel', exact: true }); }

    async add(master: Master, name: string) {

        await this.openAdd(master);

        await this.dialogName.fill(name);

        await this.dialogAdd.click();

        await expect(this.toast(message(orgData.messages.added, { singular: master.singular, name }))).toBeVisible();

        await expect(this.dialog).toHaveCount(0);

    }

    async deactivate(master: Master, name: string) {

        await (await this.findRow(name)).getByRole('button', { name: 'Deactivate', exact: true }).click();

        await expect(this.dialog).toContainText(message(orgData.dialogs.deactivateTitle, { singular: master.singular }));

        await this.dialog.getByRole('button', { name: 'Deactivate', exact: true }).click();

        await expect(this.toast(message(orgData.messages.deactivated, { name }))).toBeVisible();

        await expect(this.dialog).toHaveCount(0);

    }

    async activate(master: Master, name: string) {

        await (await this.findRow(name)).getByRole('button', { name: 'Activate', exact: true }).click();

        await expect(this.dialog).toContainText(message(orgData.dialogs.activateTitle, { singular: master.singular }));

        await this.dialog.getByRole('button', { name: 'Activate', exact: true }).click();

        await expect(this.toast(message(orgData.messages.activated, { name }))).toBeVisible();

        await expect(this.dialog).toHaveCount(0);

    }

    get deleteConfirmButton(): Locator { return this.dialog.getByRole('button', { name: orgData.dialogs.deleteConfirm, exact: true }); }

    async openDelete(name: string) {

        await (await this.findRow(name)).getByRole('button', { name: 'Delete', exact: true }).click();

        await expect(this.dialog).toContainText(orgData.dialogs.deleteTitle);

    }

    async remove(master: Master, name: string) {

        await this.openDelete(name);

        await this.dialog.getByRole('textbox').fill(name);

        await this.deleteConfirmButton.click();

        await expect(this.toast(message(orgData.messages.deleted, { singular: master.singular, name }))).toBeVisible();

        await expect(this.dialog).toHaveCount(0);

    }

    // Whatever state a failed test left behind (open dialog, half-done action), the value is taken away from a fresh page
    async discard(master: Master, name: string) {

        await this.page.goto(orgData.path);

        await this.waitForLoaded();

        await this.openMaster(master);

        if (await this.has(name)) await this.remove(master, name);

    }

    // ---------- Daily Log Categories ----------

    async openCategories() {

        await this.openTab(orgData.categories.tab);

        await expect(this.main.getByRole('columnheader').first()).toHaveText(new RegExp(`^${escapeRegExp(orgData.categories.columns[0])}$`, 'i'));

    }

    scopeFilter(scope: string): Locator {

        return this.main.getByRole('button', { name: scope, exact: true });

    }

    async filterScope(scope: string) {

        await this.scopeFilter(scope).click();

        await expect(this.rows.first()).toBeVisible();

        await waitForStableText(this.main);

    }

    async pageCategories(): Promise<CategoryRow[]> {

        return (await this.cells()).map(cells => ({ name: cells[0], scope: cells[1], productive: cells[2], status: cells[3] }));

    }

    async allCategories(): Promise<CategoryRow[]> {

        return this.everyPage(() => this.pageCategories());

    }

    async findCategory(name: string): Promise<Locator> {

        return this.findRow(name);

    }

    get categoryNameField(): Locator { return this.dialog.getByRole('textbox', { name: 'Category name' }); }

    get categoryScopeField(): Locator { return this.dialog.getByRole('combobox'); }

    get categoryProductive(): Locator { return this.dialog.getByRole('checkbox', { name: 'Productive' }); }

    async addCategory(input: { name: string; scope: CategoryScope; productive: boolean }) {

        await this.main.getByRole('button', { name: orgData.categories.addButton, exact: true }).click();

        await expect(this.dialog).toContainText(orgData.categories.addButton);

        await this.categoryNameField.fill(input.name);

        await this.categoryScopeField.selectOption({ label: orgData.categories.dialogScopes[input.scope] });

        await this.categoryProductive.setChecked(input.productive);

        await this.dialog.getByRole('button', { name: 'Add', exact: true }).click();

        await expect(this.toast(orgData.messages.categoryAdded)).toBeVisible();

        await expect(this.dialog).toHaveCount(0);

    }

    async renameCategory(name: string, newName: string) {

        const row = await this.findCategory(name);

        await row.getByRole('button', { name: 'Rename', exact: true }).click();

        // The name cell turns into an input: the row can no longer be found by its name, and only one row is edited at a time
        const field = this.rows.getByRole('textbox');

        await field.fill(newName);

        await field.press('Enter');

        await expect(this.toast(orgData.messages.categoryRenamed)).toBeVisible();

    }

    async deactivateCategory(name: string) {

        await (await this.findCategory(name)).getByRole('button', { name: 'Deactivate', exact: true }).click();

        await expect(this.rows.filter({ has: this.page.getByRole('cell', { name, exact: true }) }).getByRole('button', { name: 'Activate', exact: true })).toBeVisible();

    }

    async activateCategory(name: string) {

        await (await this.findCategory(name)).getByRole('button', { name: 'Activate', exact: true }).click();

        await expect(this.rows.filter({ has: this.page.getByRole('cell', { name, exact: true }) }).getByRole('button', { name: 'Deactivate', exact: true })).toBeVisible();

    }

    // Categories cannot be deleted: the ones of a test are deactivated so that no form offers them
    async retireCategories(names: string[]) {

        await this.page.goto(orgData.path);

        await this.waitForLoaded();

        await this.openCategories();

        for (const name of names) {

            const row = await this.findCategory(name);

            if (await row.count() > 0 && await row.getByRole('button', { name: 'Deactivate', exact: true }).count() > 0) await this.deactivateCategory(name);

        }

    }

}
