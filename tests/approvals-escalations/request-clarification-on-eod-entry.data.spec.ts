import { test, expect, reviewer } from '../../fixtures/flows-fixtures';
import approvalsData from '../../test-data/approvalsdata.json';

const view = approvalsData.views.reporting.find(item => item.role === reviewer.role)!;

// The whole life of a clarification: asked, answered, acknowledged, resolved, and then decided
test('Sync-8 | Verify request clarification on EOD entry', { tag: '@regression' }, async ({ page, sidebar, approvals, eodInbox, eodHistory, newEmployee, onboard, seedEntries, signInAs, signInWith }) => {

    test.setTimeout(420000);

    const employee = await newEmployee();

    await onboard(employee);

    const [entry] = await seedEntries(employee, 1);

    await signInAs(reviewer);

    await sidebar.clickLink('/my-reports/eod-inbox');
    await eodInbox.waitForLoaded();

    const reviewerThreads = await eodInbox.count('Needs Response');

    await sidebar.clickLink(view.path);
    await approvals.waitForLoaded();

    const pending = await approvals.tabCount('Pending');

    await test.step('Reviewer asks a question: the entry stays pending and the thread needs a response', async () => {

        await approvals.reviewEntry(entry.description);

        await approvals.actionButton('Request Clarification').click();

        await eodInbox.reply(approvalsData.clarificationMessage);

        await expect(page.getByText('Needs Response').first()).toBeVisible();

        await page.keyboard.press('Escape');

        if (await approvals.dialog.count() > 0) {

            await page.keyboard.press('Escape');

        }

        await expect(approvals.dialog).toHaveCount(0);

        expect(await approvals.tabCount('Pending')).toBe(pending);

    });

    await test.step('Approve and Reject are off while the clarification is open', async () => {

        await approvals.reviewEntry(entry.description);

        await expect(approvals.actionButton('Approve')).toBeDisabled();
        await expect(approvals.actionButton('Reject')).toBeDisabled();
        await expect(approvals.actionButton('Open clarification chat')).toBeVisible();

        await approvals.closeDialog();

    });

    await test.step('The thread is in the EOD Inbox of the reviewer and of the employee', async () => {

        await sidebar.clickLink('/my-reports/eod-inbox');
        await eodInbox.waitForLoaded();

        // eslint-disable-next-line playwright/prefer-to-have-count -- count() of the page object reads the number shown for the tab, it is not a locator
        expect(await eodInbox.count('Needs Response')).toBe(reviewerThreads + 1);

        await signInWith(employee.email, employee.password);

        await sidebar.clickLink('/employee/eod-inbox');
        await eodInbox.waitForLoaded();

        await eodInbox.openThread(entry.displayDate);

        await expect(page.getByText(approvalsData.clarificationMessage, { exact: true }).first()).toBeVisible();
        await expect.poll(() => eodInbox.rowStatus(entry.displayDate)).toBe('Needs Response');

    });

    await test.step('Employee replies and the reviewer sees the reply', async () => {

        await eodInbox.reply(approvalsData.clarificationReply);

        await signInAs(reviewer);

        await sidebar.clickLink('/my-reports/eod-inbox');
        await eodInbox.waitForLoaded();

        await eodInbox.openThread(entry.displayDate);

        await expect(page.getByText(approvalsData.clarificationReply, { exact: true }).first()).toBeVisible();

    });

    await test.step('Reviewer acknowledges, then resolves: the entry is back in Approvals', async () => {

        await eodInbox.setStatus('Acknowledged');

        // Still blocked while it is only acknowledged
        await sidebar.clickLink(view.path);
        await approvals.waitForLoaded();

        await approvals.reviewEntry(entry.description);

        await expect(approvals.actionButton('Approve')).toBeDisabled();

        await approvals.closeDialog();

        await sidebar.clickLink('/my-reports/eod-inbox');
        await eodInbox.waitForLoaded();

        await eodInbox.openThread(entry.displayDate);

        await eodInbox.setStatus('Resolved');

        await expect.poll(() => eodInbox.rowStatus(entry.displayDate)).toBe('Resolved');

        await sidebar.clickLink(view.path);
        await approvals.waitForLoaded();

        await approvals.reviewEntry(entry.description);

        await expect(approvals.actionButton('Approve')).toBeEnabled();
        await expect(approvals.actionButton('Reject')).toBeEnabled();

        await approvals.closeDialog();

    });

    await test.step('The reviewer can now decide the entry', async () => {

        await approvals.approveEntry(entry.description);

        await signInWith(employee.email, employee.password);

        // The employee sees the clarification as resolved
        await sidebar.clickLink('/employee/eod-inbox');
        await eodInbox.waitForLoaded();

        await expect.poll(() => eodInbox.rowStatus(entry.displayDate)).toBe('Resolved');

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

        await eodHistory.filterByDates(entry.displayDate, entry.displayDate);

        await expect.poll(async () => (await eodHistory.pageEntries())[0]?.status).toContain('Approved');

    });

});
