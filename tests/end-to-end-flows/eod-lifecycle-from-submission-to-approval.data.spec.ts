import { test, expect, reviewer, flowsData } from '../../fixtures/flows-fixtures';
import { isoDate } from '../../utils/Dateutil';

test('Sync-20 | Verify EOD Lifecycle From Submission to Approval', { tag: '@regression' }, async ({ page, sidebar, signInAs, signInWith, newEmployee, changePassword, workday, dailyLog, approvals, eodHistory }) => {

    test.setTimeout(300000);

    const employee = await newEmployee();
    const description = `QA lifecycle ${employee.employeeId}`;

    await signInWith(employee.email, employee.temporaryPassword);
    await changePassword.waitForLoaded();
    await changePassword.set(employee.password);
    await expect(page).toHaveURL(/\/dashboard$/);

    // A past working day, so that nothing of the test shows in the figures of today
    const day = await workday();

    await test.step('The employee submits the day', async () => {

        // The categories of a bench log are the ones the app offers: none is typed here
        const [category] = await dailyLog.categoryOptions(day);

        await dailyLog.submitEntry(day, [{ category, hours: flowsData.bench.hours, description, status: flowsData.bench.status }], flowsData.bench.nextDayPlan);

    });

    await test.step('My EOD History shows it waiting for the reviewer', async () => {

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

        const entry = async () => (await eodHistory.pageEntries()).find(row => isoDate(row.date) === day);

        expect(await entry(), 'The submitted day in the history').toBeDefined();
        expect((await entry())!.hours).toBe(8);

        // The row shows the plain status first and the one of the reviewer once the details are loaded
        await expect.poll(async () => eodHistory.freshStatusOf(day), { timeout: 60000 }).toBe(`${reviewer.displayName}: Pending`);

    });

    await test.step('The reviewer finds the entry in Pending Approvals and approves it', async () => {

        await signInAs(reviewer);
        await sidebar.clickLink('/my-reports/approvals');
        await approvals.waitForLoaded();
        await approvals.search(employee.name);

        const card = (await approvals.getCards()).find(item => item.text.includes(description));

        expect(card, 'Card of the entry').toBeDefined();
        expect(card!.employee).toBe(employee.name);
        expect(card!.date).toBe(day);
        expect(card!.loggedHours).toBe(8);

        await approvals.approveEntry(description);

        expect(await approvals.cardIndexWith(description)).toBe(-1);

        await approvals.openTab('Approved');

        const approved = (await approvals.getCards()).find(item => item.text.includes(description));

        expect(approved, 'Card of the entry in the Approved tab').toBeDefined();
        expect(approved!.decided).toBe(true);

    });

    await test.step('The employee sees the day as approved', async () => {

        await signInWith(employee.email, employee.password);
        await expect(page).toHaveURL(/\/dashboard$/);

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

        await expect.poll(async () => eodHistory.freshStatusOf(day), { timeout: 60000 }).toMatch(/Approved/);

    });

});
