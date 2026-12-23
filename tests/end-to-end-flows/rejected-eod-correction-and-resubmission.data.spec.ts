import { test, expect, reviewer, flowsData } from '../../fixtures/flows-fixtures';

test('Sync-20 | Verify Rejected EOD Correction and Resubmission', { tag: '@regression' }, async ({ page, sidebar, signInAs, signInWith, newEmployee, onboard, workday, dailyLog, approvals, eodHistory, dashboard }) => {

    test.setTimeout(420000);

    const employee = await newEmployee();

    await onboard(employee);

    // A past working day, so that nothing of the test shows in the figures of today
    const day = await workday();
    const dayOfMonth = Number(day.slice(-2));
    const first = `QA first ${employee.employeeId}`;
    const corrected = `QA corrected ${employee.employeeId}`;
    const reason = flowsData.rejectionReason;

    const openHistory = async () => {

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

    };

    // The state of the day in the calendar of the dashboard, as the server has it now
    const calendarStatus = async () => {

        await page.goto('/dashboard');
        await dashboard.waitForLoaded();

        return (await dashboard.getCalendarDays()).find(item => item.day === dayOfMonth)?.status;

    };

    const reviewerOpensApprovals = async () => {

        await signInAs(reviewer);
        await sidebar.clickLink('/my-reports/approvals');
        await approvals.waitForLoaded();
        await approvals.search(employee.name);

    };

    await test.step('The employee submits the day and the reviewer rejects it with a reason', async () => {

        const [category] = await dailyLog.categoryOptions(day);

        await dailyLog.submitEntry(day, [{ category, hours: flowsData.bench.hours, description: first, status: flowsData.bench.status }], flowsData.bench.nextDayPlan);

        await reviewerOpensApprovals();

        await approvals.rejectEntry(first, reason);

        expect(await approvals.cardIndexWith(first), 'The rejected entry leaves Pending').toBe(-1);

        await approvals.openTab('Rejected');

        const rejected = (await approvals.getCards()).find(item => item.text.includes(first));

        expect(rejected, 'Card of the entry in the Rejected tab').toBeDefined();
        expect(rejected!.rejectionReason).toContain(reason);

    });

    await test.step('The employee sees the rejection with its reason in the calendar, the history and the form', async () => {

        await signInWith(employee.email, employee.password);
        await expect(page).toHaveURL(/\/dashboard$/);

        await expect.poll(calendarStatus, { timeout: 60000 }).toBe('Rejected');

        await openHistory();
        await expect.poll(async () => eodHistory.freshStatusOf(day), { timeout: 60000 }).toContain(`${reviewer.displayName}: Rejected`);
        expect(await eodHistory.freshStatusOf(day)).toContain(reason);

        await dailyLog.open(day);
        await expect(dailyLog.main.getByText('Edit your log and resubmit below.')).toBeVisible();
        await expect(dailyLog.main).toContainText(reason);

        // The log is kept as it was sent, so only what is wrong has to be corrected
        await expect(dailyLog.descriptions.first()).toHaveValue(first);

    });

    await test.step('The employee corrects the log and sends it again', async () => {

        await dailyLog.correctAndResubmit(day, corrected);

        await openHistory();

        // The row may still mention the earlier rejection: it is the status of the reviewer that has to be Pending again
        await expect.poll(async () => eodHistory.freshStatusOf(day), { timeout: 60000 }).toContain(`${reviewer.displayName}: Pending`);

        await expect.poll(calendarStatus, { timeout: 60000 }).toBe('Pending');

    });

    await test.step('The reviewer gets the corrected log as a new pending entry and approves it', async () => {

        await reviewerOpensApprovals();

        const cards = await approvals.getCards();

        expect(cards.some(item => item.text.includes(first)), 'The first version is not pending any more').toBe(false);

        const card = cards.find(item => item.text.includes(corrected));

        expect(card, 'Card of the corrected log').toBeDefined();
        expect(card!.employee).toBe(employee.name);
        expect(card!.date).toBe(day);
        expect(card!.rejectionReason).toBeNull();

        await approvals.approveEntry(corrected);

    });

    await test.step('The employee ends up with an approved day', async () => {

        await signInWith(employee.email, employee.password);
        await expect(page).toHaveURL(/\/dashboard$/);

        await openHistory();
        await expect.poll(async () => eodHistory.freshStatusOf(day), { timeout: 60000 }).toMatch(/Approved/);

        await expect.poll(calendarStatus, { timeout: 60000 }).toBe('Approved');

    });

});
