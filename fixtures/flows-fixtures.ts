import { test as base, expect, navigationData } from './navigation-fixtures';
import { UserManagementPage } from '../pages/Usermanagementpage';
import { DailyLogPage } from '../pages/Dailylogpage';
import { ApprovalsPage } from '../pages/Approvalspage';
import { EodDaysPage } from '../pages/Eoddayspage';
import { EodInboxPage } from '../pages/Eodinboxpage';
import { EmployeeDashboardPage } from '../pages/Employeedashboardpage';
import { ProjectsAllocationPage } from '../pages/Projectsallocationpage';
import { EmployeeProjectsPage } from '../pages/Employeeprojectspage';
import { EndOfDayReportPage } from '../pages/Endofdayreportpage';
import { ChangePasswordPage } from '../pages/Changepasswordpage';
import { dropSession, gotoWithRetry } from '../utils/Pageutil';
import { isoDate, dateInputFormat } from '../utils/Dateutil';
import flowsData from '../test-data/flowsdata.json';
import projectsData from '../test-data/projectsdata.json';

export type QaEmployee = {
    name: string;
    email: string;
    employeeId: string;
    // Shown once to the Admin; the user has to replace it at the first sign in
    temporaryPassword: string;
    // The password the tests give the account
    password: string;
};

export type SeededEntry = {
    // yyyy-mm-dd and dd-mm-yyyy of the entry date
    isoDate: string;
    displayDate: string;
    // A text that only this entry has, to find its card
    description: string;
};

type FlowsFixtures = {
    eodInbox: EodInboxPage;
    userManagement: UserManagementPage;
    dailyLog: DailyLogPage;
    approvals: ApprovalsPage;
    eodHistory: EodDaysPage;
    changePassword: ChangePasswordPage;
    dashboard: EmployeeDashboardPage;
    projectsPage: ProjectsAllocationPage;
    myProjects: EmployeeProjectsPage;
    eodReport: EndOfDayReportPage;
    // The Admin creates an Employee for the test. The account is deleted when the test ends, whatever happened in it
    newEmployee: () => Promise<QaEmployee>;
    // The first sign in of an account: the temporary password is replaced by the password of the tests
    onboard: (employee: QaEmployee) => Promise<void>;
    // The day the test employee logs: the newest past working day without an entry, or today when the month has none yet (the 1st)
    workday: () => Promise<string>;
    // Signs in as the employee (who has been onboarded) and submits a bench log for each of the newest `count` past working days, so a test has entries of its own to decide.
    // The test is skipped when the month has not got that many days yet
    seedEntries: (employee: QaEmployee, count: number) => Promise<SeededEntry[]>;
    // Signs in with any account (signs the previous one out first)
    signInWith: (email: string, password: string) => Promise<void>;
};

// The user list only allows letters in a name and writes it with a capital letter: digits become letters, so every account has its own name
const letters = (digits: string) => [...digits].map((digit, index) => (index === 0 ? 'ABCDEFGHIJ' : 'abcdefghij')[Number(digit)]).join('');

export const admin = navigationData.roles.find(role => role.role === 'Admin')!;
export const reviewer = navigationData.roles.find(role => role.role === 'Super Admin')!;

export const test = base.extend<FlowsFixtures>({

    userManagement: async ({ page }, use) => { await use(new UserManagementPage(page)); },

    dailyLog: async ({ page }, use) => { await use(new DailyLogPage(page)); },

    eodInbox: async ({ page }, use) => { await use(new EodInboxPage(page)); },

    approvals: async ({ page }, use) => { await use(new ApprovalsPage(page)); },

    eodHistory: async ({ page }, use) => { await use(new EodDaysPage(page)); },

    changePassword: async ({ page }, use) => { await use(new ChangePasswordPage(page)); },

    dashboard: async ({ page }, use) => { await use(new EmployeeDashboardPage(page)); },

    projectsPage: async ({ page }, use) => { await use(new ProjectsAllocationPage(page)); },

    myProjects: async ({ page }, use) => { await use(new EmployeeProjectsPage(page)); },

    eodReport: async ({ page }, use) => { await use(new EndOfDayReportPage(page)); },

    workday: async ({ sidebar, dashboard }, use) => {

        await use(async () => {

            await sidebar.clickLink('/dashboard');
            await dashboard.waitForLoaded();

            return (await dashboard.latestOpenWorkday()) ?? isoDate(new Date());

        });

    },

    seedEntries: async ({ sidebar, dashboard, dailyLog, signInWith }, use) => {

        await use(async (employee: QaEmployee, count: number) => {

            await signInWith(employee.email, employee.password);

            await sidebar.clickLink('/dashboard');
            await dashboard.waitForLoaded();

            const days = (await dashboard.openWorkdays()).slice(0, count);

            test.skip(days.length < count, `The employee has only ${days.length} past working day(s) without an entry this month, ${count} are needed`);

            const entries: SeededEntry[] = [];

            for (const [index, day] of days.entries()) {

                const [year, month, date] = day.split('-').map(Number);
                const [category] = await dailyLog.categoryOptions(day);
                const description = `QA approvals ${employee.employeeId} ${index + 1}`;

                await dailyLog.submitEntry(day, [{ category, hours: flowsData.bench.hours, description, status: flowsData.bench.status }], flowsData.bench.nextDayPlan);

                entries.push({ isoDate: day, displayDate: dateInputFormat(new Date(year, month - 1, date)), description });

            }

            return entries;

        });

    },

    signInWith: async ({ page, loginPage, topBar }, use) => {

        await use(async (email: string, password: string) => {

            const signInButton = page.getByRole('button', { name: 'Sign in' });

            await gotoWithRetry(page, '/login');

            await signInButton.or(topBar.accountButton).first().waitFor();

            if (await topBar.accountButton.isVisible()) {
                await topBar.signOut();
                await expect(signInButton).toBeVisible();
            }

            await loginPage.login(email, password);

        });

    },

    onboard: async ({ page, signInWith, changePassword }, use) => {

        await use(async (employee: QaEmployee) => {

            await signInWith(employee.email, employee.temporaryPassword);

            await changePassword.waitForLoaded();

            await changePassword.set(employee.password);

            await expect(page).toHaveURL(/\/dashboard$/, { timeout: 45000 });

        });

    },

    newEmployee: async ({ page, sidebar, signInAs, userManagement, approvals }, use) => {

        const created: QaEmployee[] = [];

        await use(async () => {

            // Two accounts of one test must not share a name: the counter keeps them apart
            const stamp = String(Date.now() + created.length).slice(-6);
            const name = `${flowsData.user.namePrefix} ${letters(stamp)}`;
            const email = `${flowsData.user.emailName}+${stamp}@${flowsData.user.domain}`;
            const employeeId = `${flowsData.user.employeeIdPrefix}${stamp}`;

            await signInAs(admin);

            await sidebar.clickLink('/admin/users');
            await userManagement.waitForLoaded();

            const { temporaryPassword } = await userManagement.createUser({ name, email, employeeId, manager: reviewer.displayName });

            const employee = { name, email, employeeId, temporaryPassword, password: `Qa!${stamp}Zz#` };

            created.push(employee);

            return employee;

        });

        // Whatever state the test ended in (even the page that asks for a new password), the accounts are removed.
        // The application keeps the entries of a deleted user: the ones still waiting for the reviewer are decided first, so no card of a test is left in the inbox of a real person
        if (created.length > 0) {

            await dropSession(page);

            try {

                await signInAs(reviewer);

                await sidebar.clickLink('/my-reports/approvals');
                await approvals.waitForLoaded();

                for (const employee of created) {

                    await approvals.search(employee.name);

                    for (let guard = 0; guard < 10 && await approvals.cardIndexWith(employee.name) >= 0; guard++) await approvals.approveEntry(employee.name);

                }

            } catch (error) {

                // The accounts are removed anyway; the note tells that entries of the test may be left in the inbox
                test.info().annotations.push({ type: 'cleanup', description: `Pending entries of the test employees could not be decided: ${String(error).split('\n')[0]}` });

            }

            await signInAs(admin);

            await sidebar.clickLink('/admin/users');
            await userManagement.waitForLoaded();

            for (const employee of created) {

                await userManagement.findUser(employee.name);

                // The filter is applied a moment after typing: the account is looked for before it is taken as gone
                const listed = await userManagement.actionsButton(employee.name).waitFor({ timeout: 5000 }).then(() => true, () => false);

                if (listed) await userManagement.deleteUser(employee.name, employee.email);

            }

        }

    },
});

export { expect, navigationData, flowsData, projectsData };
