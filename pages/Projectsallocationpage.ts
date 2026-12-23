import { Page, Locator, expect } from '@playwright/test';
import { isoDate } from '../utils/Dateutil';
import { normalizeText, escapeRegExp } from '../utils/Textutil';
import { waitForStableText, waitUntilStable } from '../utils/Pageutil';
import { UserManagementPage } from './Usermanagementpage';

export type ProjectRow = {
    code: string;
    name: string;
    type: string;
    client: string;
    timeline: string;
    teamLead: string;
    headcount: number;
    status: string;
};

export type AllocationRow = {
    employee: string;
    employeeId: string;
    project: string;
    percent: number;
    from: string;
    to: string;
};

export type ProjectInput = {
    code?: string;
    name?: string;
    type?: 'Client' | 'Internal';
    client?: string;
    teamLead?: string;
    manager?: string;
    start?: Date;
    end?: Date | null;
    status?: 'Active' | 'On Hold' | 'Completed' | 'Inactive';
};

export type AllocationInput = {
    project?: string;
    employees?: string[];
    from?: Date;
    to?: Date | null;
    percent?: number;
};

export type LiveAllocationData = {
    project: string;
    projectName: string;
    otherProject: string;
    employee: string;
    employeeName: string;
    employeeId: string;
    secondEmployee: string;
    secondEmployeeName: string;
    secondEmployeeId: string;
    // An employee whose allocations add up to 100%, when there is one
    fullyAllocated: { label: string; name: string; total: number } | null;
};

export const personName = (label: string) => label.replace(/ \(NF-.*$/, '');

// 2026-12-21, the value of the date inputs
export { isoDate };

// The "Projects & Allocation" page of the Admin: the Projects tab and the Allocation tab
export class ProjectsAllocationPage {

    readonly page: Page;
    readonly main: Locator;
    readonly heading: Locator;
    readonly subtitle: Locator;
    readonly projectsTab: Locator;
    readonly allocationTab: Locator;
    readonly newProjectButton: Locator;
    readonly newAllocationButton: Locator;

    readonly projectCount: Locator;
    readonly allocationCount: Locator;
    readonly footer: Locator;

    readonly statusFilter: Locator;
    readonly leadFilter: Locator;
    readonly projectSearch: Locator;

    readonly allocationProjectFilter: Locator;
    readonly employeeSearch: Locator;

    readonly rows: Locator;
    readonly nextPage: Locator;
    readonly previousPage: Locator;
    readonly dialog: Locator;

    constructor(page: Page) {

        this.page = page;

        this.main = page.locator('main');

        this.heading = page.getByRole('heading', { name: 'Projects & Allocation', exact: true });
        this.subtitle = page.getByText('Manage projects and employee allocations across your portfolio.');

        this.projectsTab = page.getByRole('button', { name: 'Projects', exact: true });
        this.allocationTab = page.getByRole('button', { name: 'Allocation', exact: true });

        this.newProjectButton = page.getByRole('button', { name: 'New Project', exact: true });
        this.newAllocationButton = page.getByRole('button', { name: 'New Allocation', exact: true });

        this.projectCount = this.main.getByText(/^\d+ projects?$/);
        this.allocationCount = this.main.getByText(/^\d+ allocations?$/);
        this.footer = this.main.getByText(/^Showing \d+ to \d+ of \d+ (projects|allocations)$/);

        this.statusFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'Filter by status' }) });
        this.leadFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'Filter by Team Lead' }) });
        this.projectSearch = page.getByPlaceholder('Search project', { exact: true });

        this.allocationProjectFilter = this.main.locator('select').filter({ has: page.locator('option', { hasText: 'All projects' }) });
        this.employeeSearch = page.getByPlaceholder('Search employee', { exact: true });

        this.rows = this.main.locator('tbody tr');

        this.nextPage = page.getByRole('button', { name: 'Next page' });
        this.previousPage = page.getByRole('button', { name: 'Previous page' });

        this.dialog = page.getByRole('dialog');

    }

    // ---------- Page and tabs ----------

    async waitForLoaded() {

        await expect(this.heading).toBeVisible({ timeout: 60000 });
        await expect(this.projectsTab).toBeVisible();
        await expect(this.projectCount).toBeVisible({ timeout: 60000 });
        await expect(this.rows.first()).toBeVisible({ timeout: 60000 });

    }

    async settle() {

        await waitForStableText(this.main);

    }

    async showProjects() {

        await this.projectsTab.click();
        await expect(this.projectCount).toBeVisible({ timeout: 30000 });

        // The rows arrive after the count: a row, or the message that there is none
        await expect(this.rows.first().locator('td').first()).toBeVisible({ timeout: 30000 });
        await this.settle();

    }

    async showAllocations() {

        await this.allocationTab.click();
        await expect(this.allocationCount).toBeVisible({ timeout: 30000 });

        // The rows arrive after the count: a row, or the message that there is none
        await expect(this.rows.first().locator('td').first()).toBeVisible({ timeout: 30000 });
        await this.settle();

    }

    // "24 allocations" -> 24. The number shows 0 for a moment while the list is loaded again, so the rows are waited for
    async allocationTotal(): Promise<number> {

        await expect(this.rows.first()).toBeVisible();
        await this.settle();

        return Number((await this.allocationCount.innerText()).match(/^(\d+)/)![1]);

    }

    // "10 projects" -> 10
    async projectTotal(): Promise<number> {

        await expect(this.rows.first()).toBeVisible();
        await this.settle();

        return Number((await this.projectCount.innerText()).match(/^(\d+)/)![1]);

    }

    // "Showing 1 to 12 of 24 allocations" -> { from: 1, to: 12, of: 24 }, no footer when nothing is found
    async shown(): Promise<{ from: number; to: number; of: number }> {

        if (await this.footer.count() === 0) return { from: 0, to: 0, of: 0 };

        const match = (await this.footer.innerText()).match(/Showing (\d+) to (\d+) of (\d+)/)!;

        return { from: Number(match[1]), to: Number(match[2]), of: Number(match[3]) };

    }

    async emptyMessage(): Promise<string> {

        return normalizeText(await this.rows.first().innerText());

    }

    async columns(): Promise<string[]> {

        return (await this.main.locator('thead th').allInnerTexts()).map(normalizeText);

    }

    // The toast that confirms an action
    toast(text: string | RegExp): Locator {

        return this.page.getByText(text).first();

    }

    private async cells(): Promise<string[][]> {

        return this.rows.evaluateAll(trs =>
            trs.map(tr => [...tr.querySelectorAll('td')].map(td => (td as HTMLElement).innerText.trim()))
        );

    }

    // Runs through every page of the open list
    private async everyPage<T>(read: () => Promise<T[]>): Promise<T[]> {

        const all: T[] = [];

        for (let guard = 0; guard < 50; guard++) {

            all.push(...await read());

            // A list that fits on one page has a pager with a disabled Next button, an empty list has no pager
            if (await this.nextPage.count() === 0 || !await this.nextPage.isEnabled()) break;

            const before = (await this.shown()).from;

            await this.nextPage.click();

            await expect.poll(async () => (await this.shown()).from).toBeGreaterThan(before);

        }

        // Back to the first page
        while (await this.previousPage.count() > 0 && await this.previousPage.isEnabled()) {

            const before = (await this.shown()).from;

            await this.previousPage.click();

            await expect.poll(async () => (await this.shown()).from).toBeLessThan(before);

        }

        return all;

    }

    // ---------- Projects tab ----------

    // Code, name, type, client, timeline, team lead, headcount and status of the rows of the open page
    async projects(): Promise<ProjectRow[]> {

        if (await this.rows.count() === 0 || await this.rows.first().locator('td').count() < 8) return [];

        return (await this.cells()).map(cells => ({
            code: normalizeText(cells[0]),
            name: normalizeText(cells[1]),
            type: normalizeText(cells[2]),
            client: normalizeText(cells[3]),
            timeline: normalizeText(cells[4]),
            teamLead: normalizeText(cells[5]),
            headcount: Number(normalizeText(cells[6])),
            status: normalizeText(cells[7]),
        }));

    }

    async allProjects(): Promise<ProjectRow[]> {

        return this.everyPage(() => this.projects());

    }

    // Filters of the projects: status, team lead and the search of the name. An empty value is "no filter"
    async filterProjects({ status, lead, search }: { status?: string; lead?: string; search?: string }) {

        if (status !== undefined) {
            if (status) await this.statusFilter.selectOption({ label: status });
            else await this.statusFilter.selectOption({ index: 0 });
        }

        if (lead !== undefined) {
            if (lead) await this.leadFilter.selectOption({ label: lead });
            else await this.leadFilter.selectOption({ index: 0 });
        }

        if (search !== undefined) await this.projectSearch.fill(search);

        await expect(this.rows.first()).toBeVisible();

        await this.settle();

    }

    async clearProjectFilters() {

        await this.filterProjects({ status: '', lead: '', search: '' });

    }

    rowOfProject(name: string): Locator {

        return this.rows.filter({ has: this.page.getByRole('cell', { name, exact: true }) });

    }

    // ---------- Project dialog (new and edit) ----------

    get codeField(): Locator { return this.dialog.getByRole('textbox').nth(0); }
    get nameField(): Locator { return this.dialog.getByRole('textbox').nth(1); }
    get typeField(): Locator { return this.dialog.locator('select').filter({ has: this.page.locator('option', { hasText: 'Select Project Type' }) }); }
    get clientField(): Locator { return this.dialog.getByPlaceholder('e.g. Meridian Bank', { exact: true }); }
    get statusField(): Locator { return this.dialog.locator('select').filter({ has: this.page.locator('option', { hasText: 'On Hold' }) }); }
    get teamLeadField(): Locator { return this.dialog.getByPlaceholder('Select Team Lead…', { exact: true }); }
    get managerField(): Locator { return this.dialog.getByPlaceholder('Select Project Manager…', { exact: true }); }
    get startField(): Locator { return this.dialog.getByRole('textbox', { name: 'Start Date', exact: true }); }
    get endField(): Locator { return this.dialog.getByRole('textbox', { name: 'End Date', exact: true }); }
    get submitProjectButton(): Locator { return this.dialog.getByRole('button', { name: /^(Create Project|Save Changes)$/ }); }
    get cancelButton(): Locator { return this.dialog.getByRole('button', { name: 'Cancel', exact: true }); }
    get closeButton(): Locator { return this.dialog.getByRole('button', { name: 'Close dialog' }); }

    async openNewProject() {

        await this.newProjectButton.click();

        await expect(this.dialog).toContainText('New Project');

    }

    // The project is found by its name, or by its code when names or codes repeat in the list (the code is unique)
    async openEditProject(name: string, code?: string) {

        const row = code ? this.rows.filter({ has: this.page.getByRole('cell', { name: code, exact: true }) }).filter({ has: this.page.getByRole('cell', { name, exact: true }) }) : this.rowOfProject(name);

        // The project may be on another page of the list: it is searched by its name
        if (await row.count() === 0) await this.filterProjects({ search: name });

        await row.first().getByRole('button', { name: 'Edit' }).click();

        await expect(this.dialog).toContainText('Edit Project');

        // The fields are filled a moment after the dialog opens
        await expect(this.codeField).not.toHaveValue('');
        await expect(this.nameField).not.toHaveValue('');
        await expect(this.teamLeadField).not.toHaveValue('');
        await expect(this.managerField).not.toHaveValue('');

    }

    async closeDialog() {

        await this.cancelButton.click();

        await expect(this.dialog).toHaveCount(0);

    }

    // The suggestions of a person list are shown outside of the dialog
    async pickPersonForTest(field: Locator, text: string) {

        await this.pickPerson(field, text);

    }

    private async pickPerson(field: Locator, text: string) {

        await field.click();
        await field.fill(text.replace(/ \(NF-.*$/, ''));

        await this.page.getByText(text, { exact: true }).click();

    }

    // Only the given fields are changed, so the same method fills a new project and edits an old one
    async fillProject(input: ProjectInput) {

        if (input.code !== undefined) await this.codeField.fill(input.code);
        if (input.name !== undefined) await this.nameField.fill(input.name);
        if (input.type) await this.typeField.selectOption({ label: input.type });
        if (input.client !== undefined) await this.clientField.fill(input.client);
        if (input.status) await this.statusField.selectOption({ label: input.status });
        if (input.teamLead) await this.pickPerson(this.teamLeadField, input.teamLead);
        if (input.manager) await this.pickPerson(this.managerField, input.manager);
        if (input.start) await this.dialog.locator('input[type=date]').first().fill(isoDate(input.start));

        if (input.end) await this.dialog.locator('input[type=date]').nth(1).fill(isoDate(input.end));
        else if (input.end === null) await this.endField.fill('');

    }

    async createProject(input: ProjectInput & { code: string; name: string }) {

        await this.openNewProject();
        await this.fillProject(input);
        await this.submitProjectButton.click();

        await expect(this.toast('Project created')).toBeVisible();
        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    async editProject(name: string, input: ProjectInput) {

        await this.openEditProject(name);
        await this.fillProject(input);
        await this.submitProjectButton.click();

        await expect(this.toast('Project updated')).toBeVisible();
        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    // The values of the fields of the open project dialog
    async projectFormValues() {

        return {
            code: await this.codeField.inputValue(),
            name: await this.nameField.inputValue(),
            type: await this.typeField.evaluate(select => (select as HTMLSelectElement).selectedOptions[0].text),
            client: await this.clientField.isVisible() ? await this.clientField.inputValue() : '',
            teamLead: await this.teamLeadField.inputValue(),
            manager: await this.managerField.inputValue(),
            start: await this.startField.inputValue(),
            end: await this.endField.inputValue(),
        };

    }

    // ---------- Allocation tab ----------

    async allocations(): Promise<AllocationRow[]> {

        if (await this.rows.count() === 0 || await this.rows.first().locator('td').count() < 5) return [];

        return (await this.cells()).map(cells => {

            const person = normalizeText(cells[0]).match(/^(.*?) (NF-\S+)$/)!;

            return {
                employee: person[1],
                employeeId: person[2],
                project: normalizeText(cells[1]),
                percent: Number(normalizeText(cells[2]).replace('%', '')),
                from: normalizeText(cells[3]),
                to: normalizeText(cells[4]),
            };

        });

    }

    async allAllocations(): Promise<AllocationRow[]> {

        return this.everyPage(() => this.allocations());

    }

    async filterAllocations({ project, search }: { project?: string; search?: string }) {

        if (project !== undefined) {
            if (project) await this.allocationProjectFilter.selectOption({ label: project });
            else await this.allocationProjectFilter.selectOption({ index: 0 });
        }

        if (search !== undefined) await this.employeeSearch.fill(search);

        // The rows are gone for a moment while the list is filtered: a row, or the message that there is none, comes back
        await expect(this.rows.first()).toBeVisible();

        await this.settle();

    }

    async clearAllocationFilters() {

        await this.filterAllocations({ project: '', search: '' });

    }

    // The row of an employee in a project: the employee is found by employee id, as names can be part of other names
    allocationRow(employeeId: string, project: string): Locator {

        return this.rows.filter({ hasText: new RegExp(`${escapeRegExp(employeeId)}(?!\\d)`) }).filter({ hasText: project });

    }

    // ---------- Allocation dialog (new and edit) ----------

    get allocationProjectField(): Locator { return this.dialog.locator('select').filter({ has: this.page.locator('option', { hasText: 'Select project' }) }); }
    // The only input without a label: its placeholder is gone once an employee is chosen
    get employeesField(): Locator { return this.dialog.locator('input:not([aria-label])'); }
    get fromField(): Locator { return this.dialog.getByRole('textbox', { name: 'Effective From', exact: true }); }
    get toField(): Locator { return this.dialog.getByRole('textbox', { name: 'Effective To', exact: true }); }
    get percentField(): Locator { return this.dialog.locator('select').filter({ has: this.page.locator('option', { hasText: 'Select %' }) }); }
    // "Create Allocation", or "Create 2 Allocations" when more employees are chosen
    get createAllocationButton(): Locator { return this.dialog.getByRole('button', { name: /^Create (\d+ )?Allocations?$/ }); }
    get saveAllocationButton(): Locator { return this.dialog.getByRole('button', { name: 'Save Changes', exact: true }); }

    // In the Edit dialog the project is searched and chosen like a person
    get editProjectField(): Locator { return this.dialog.getByPlaceholder('Search projects…', { exact: true }); }

    async changeAllocationProject(label: string) {

        await this.editProjectField.click();
        await this.editProjectField.fill(label.split(':')[0]);

        // The suggestions are shown after the dialog in the page
        await this.page.getByText(label, { exact: true }).last().click();

    }

    async openNewAllocation() {

        await this.newAllocationButton.click();

        await expect(this.dialog).toContainText('New Allocation');

    }

    async openEditAllocation(employeeId: string, project: string) {

        await this.allocationRow(employeeId, project).getByRole('button', { name: 'Edit' }).click();

        await expect(this.dialog).toContainText('Edit Allocation');

        // The fields are filled a moment after the dialog opens
        await expect(this.percentField).not.toHaveValue('');
        await expect(this.fromField).not.toHaveValue('');

    }

    // The suggestions of a person field, "Sravs (NF-20240041)": they are shown outside of the dialog, after the buttons
    async suggestions(field: Locator, search = ''): Promise<string[]> {

        await field.click();
        await field.fill(search);

        const read = () => this.page.getByText(/^.+ \(NF-[^)]+\)$/).evaluateAll(items =>
            items.filter(item => !item.closest('table')).map(item => (item as HTMLElement).innerText.trim())
        );

        // The suggestions are fetched while typing: they are read once the list stopped changing
        await waitUntilStable(read, 300);

        return read();

    }

    async fillAllocation(input: AllocationInput) {

        if (input.project) await this.allocationProjectField.selectOption({ label: input.project });

        for (const employee of input.employees ?? []) {

            await this.employeesField.click();
            await this.employeesField.fill(employee.replace(/ \(NF-.*$/, ''));

            await this.page.getByText(employee, { exact: true }).click();

        }

        if (input.from) await this.dialog.locator('input[type=date]').first().fill(isoDate(input.from));

        if (input.to) await this.dialog.locator('input[type=date]').nth(1).fill(isoDate(input.to));
        else if (input.to === null) await this.toField.fill('');

        if (input.percent) await this.percentField.selectOption({ label: `${input.percent}%` });

    }

    async createAllocation(input: AllocationInput & { project: string; employees: string[]; from: Date; percent: number }) {

        await this.openNewAllocation();
        await this.fillAllocation(input);

        await expect(this.createAllocationButton).toBeEnabled();
        await this.createAllocationButton.click();

        await expect(this.toast('Allocation created')).toBeVisible();
        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    async editAllocation(employeeId: string, project: string, input: AllocationInput) {

        await this.openEditAllocation(employeeId, project);
        await this.fillAllocation(input);

        await expect(this.saveAllocationButton).toBeEnabled();
        await this.saveAllocationButton.click();

        await expect(this.toast('Allocation updated')).toBeVisible();
        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    async removeAllocation(employeeId: string, project: string) {

        await this.allocationRow(employeeId, project).getByRole('button', { name: 'Remove' }).click();

        await expect(this.dialog).toContainText('Remove Allocation');

        await this.dialog.getByRole('button', { name: 'Remove', exact: true }).click();

        await expect(this.toast('Allocation removed')).toBeVisible();
        await expect(this.dialog).toHaveCount(0);

        await this.settle();

    }

    // Takes away what an earlier run left behind
    async removeAllocationsOf(employeeId: string, project: string) {

        await this.filterAllocations({ project: '', search: employeeId });

        while (await this.allocationRow(employeeId, project).count() > 0) {
            await this.removeAllocation(employeeId, project);
        }

        await this.clearAllocationFilters();

    }


    // ---------- Live data: the people and projects to act on are taken from the application ----------

    // The people the project dialog offers as Team Lead and Project Manager, "Name (NF-01008)"
    async livePeople(): Promise<{ leads: string[]; managers: string[] }> {

        await this.openNewProject();

        const leads = await this.suggestions(this.teamLeadField);
        const managers = await this.suggestions(this.managerField);

        await this.closeDialog();

        return { leads, managers };

    }

    // The ids of the people with the Employee role, read from User Management: only they are counted in the headcount of a project.
    // The page is back on the Allocation tab afterwards
    async activeEmployeeIds(): Promise<Set<string>> {

        await this.page.locator('a[href="/admin/users"]').first().click();

        const users = new UserManagementPage(this.page);

        await users.waitForLoaded();

        const ids = await users.employeeIdsWithEmployeeRole();

        await this.page.locator('a[href="/admin/projects"]').first().click();
        await this.waitForLoaded();
        await this.showAllocations();

        return ids;

    }

    // Whether the dialog accepts the employee with today as the start of the allocation
    private async canStartToday(project: string, employee: string): Promise<boolean> {

        await this.openNewAllocation();
        await this.fillAllocation({ project, employees: [employee], percent: 10 });

        // The message about the joining date shows once the employee is chosen
        await waitForStableText(this.dialog);

        const refused = await this.dialog.getByText(/cannot be earlier than the employee's joining date/).count() > 0;

        await this.closeDialog();

        return !refused;

    }

    // A project to allocate to, another one, employees with no allocation at all, and an employee who has no time left.
    // The Allocation tab has to be open
    async liveAllocationData(): Promise<LiveAllocationData | null> {

        await this.showProjects();

        const projects = (await this.allProjects()).filter(project => project.status === 'Active');

        await this.showAllocations();

        const labels = projects.map(project => `${project.code}: ${project.name}`);

        const project = labels[0];
        const otherProject = labels.find(label => label !== project);

        if (!project || !otherProject) return null;

        const allocations = await this.allAllocations();
        const busy = new Set(allocations.map(row => row.employeeId));

        // The people the dialog offers for the project
        await this.openNewAllocation();
        await this.allocationProjectField.selectOption({ label: project });

        const offered = await this.suggestions(this.employeesField);

        await this.closeDialog();

        const idOf = (label: string) => label.match(/\((NF-[^)]+)\)$/)![1];

        // The manager of the project is not counted in its headcount: they are not used as the employee of a test
        const chosen = projects.find(item => `${item.code}: ${item.name}` === project)!;

        await this.showProjects();
        await this.openEditProject(chosen.name, chosen.code);

        const managerId = (await this.managerField.inputValue()).match(/\((NF-[^)]+)\)/)?.[1];

        await this.closeDialog();
        await this.showAllocations();

        const employeeIds = await this.activeEmployeeIds();

        const candidates = offered.filter(label => employeeIds.has(idOf(label)) && !busy.has(idOf(label)) && idOf(label) !== managerId);

        // An allocation cannot start before the joining date of the employee: only the people who can start today are used
        const free: string[] = [];

        for (const label of candidates) {

            if (await this.canStartToday(project, label)) free.push(label);

            if (free.length === 2) break;

        }

        if (free.length < 2) return null;

        // The allocations of an employee that are still open are what is taken of their time
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

        const openEnd = (text: string) => text === '-' || (() => { const [day, month, year] = text.split('-').map(Number); return new Date(year, month - 1, day).getTime() >= today; })();

        const totals = new Map<string, number>();

        for (const row of allocations.filter(item => openEnd(item.to))) totals.set(row.employeeId, (totals.get(row.employeeId) ?? 0) + row.percent);

        const fullLabel = offered.find(label => totals.get(idOf(label)) === 100);

        return {
            project,
            projectName: project.replace(/^[^:]+: /, ''),
            otherProject,
            employee: free[0],
            employeeName: personName(free[0]),
            employeeId: idOf(free[0]),
            secondEmployee: free[1],
            secondEmployeeName: personName(free[1]),
            secondEmployeeId: idOf(free[1]),
            fullyAllocated: fullLabel ? { label: fullLabel, name: personName(fullLabel), total: 100 } : null,
        };

    }

}
