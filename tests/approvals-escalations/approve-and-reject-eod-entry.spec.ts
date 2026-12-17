import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';

const submitter = navigationData.roles.find(role => role.role === approvalsData.seed.submitter)!;
const reviewer = navigationData.roles.find(role => role.role === approvalsData.seed.reviewer)!;
const view = approvalsData.views.reporting.find(item => item.role === reviewer.role)!;

// The test submits its own two entries, so it can run again and again. Each one uses a day of the Admin account that has no entry yet
test('Sync-8 | Verify approve and reject EOD entry', { tag: '@mutating' }, async ({ sidebar, approvals, eodHistory, seedEntry, signInAs }) => {

    test.setTimeout(360000);

    const toApprove = await seedEntry();
    const toReject = await seedEntry();

    await signInAs(reviewer);

    await sidebar.clickLink(view.path);
    await approvals.waitForLoaded();

    const pendingBefore = await approvals.tabCount('Pending');
    const approvedBefore = await approvals.tabCount('Approved');
    const rejectedBefore = await approvals.tabCount('Rejected');

    await test.step('The submitted entries are waiting in Pending Approvals of the reviewer', async () => {

        const cards = await approvals.collectCards();

        for (const entry of [toApprove, toReject]) {

            const card = cards.find(item => item.text.includes(entry.description));

            expect(card, `Card of the entry of ${entry.displayDate}`).toBeDefined();
            expect(card!.employee).toBe(submitter.displayName);
            expect(card!.date).toBe(entry.isoDate);
            expect(card!.loggedHours).toBe(1);

        }

    });

    await test.step('Approve moves the entry from Pending to Approved', async () => {

        await approvals.approveEntry(toApprove.description);

        expect(await approvals.tabCount('Pending')).toBe(pendingBefore - 1);
        expect(await approvals.tabCount('Approved')).toBe(approvedBefore + 1);

        expect(await approvals.cardIndexWith(toApprove.description)).toBe(-1);

        await approvals.openTab('Approved');

        const approved = (await approvals.collectCards()).find(item => item.text.includes(toApprove.description));

        expect(approved, 'Card of the entry in the Approved tab').toBeDefined();
        expect(approved!.decided, 'Decided date of the entry').toBe(true);
        expect(approved!.text).toContain('Approved');

        await approvals.openTab('Pending');

    });

    await test.step('Reject asks for a reason and does nothing without it', async () => {

        await approvals.reviewEntry(toReject.description);

        await approvals.actionButton('Reject').click();

        await expect(approvals.rejectionReason()).toBeVisible();

        // Without a reason the entry cannot be rejected: the button is off or the dialog stays open
        const confirm = approvals.actionButton('Confirm Reject');

        if (await confirm.isEnabled()) {

            await confirm.click();

            await expect(approvals.rejectionReason()).toBeVisible();

        } else {

            await expect(confirm).toBeDisabled();

        }

        // Cancel leaves the entry as it was
        await approvals.actionButton('Cancel').click();

        if (await approvals.dialog.count() > 0) {

            await approvals.closeDialog();

        }

        expect(await approvals.tabCount('Pending')).toBe(pendingBefore - 1);
        expect(await approvals.tabCount('Rejected')).toBe(rejectedBefore);

    });

    await test.step('Reject with a reason moves the entry from Pending to Rejected', async () => {

        await approvals.rejectEntry(toReject.description, approvalsData.rejectionReason);

        expect(await approvals.tabCount('Pending')).toBe(pendingBefore - 2);
        expect(await approvals.tabCount('Rejected')).toBe(rejectedBefore + 1);

        expect(await approvals.cardIndexWith(toReject.description)).toBe(-1);

        await approvals.openTab('Rejected');

        const rejected = (await approvals.collectCards()).find(item => item.text.includes(toReject.description));

        expect(rejected, 'Card of the entry in the Rejected tab').toBeDefined();
        expect(rejected!.decided).toBe(true);
        expect(rejected!.rejectionReason).toBe(approvalsData.rejectionReason);

    });

    await test.step('The employee sees one entry approved and the other rejected in My EOD History', async () => {

        await signInAs(submitter);

        await sidebar.clickLink('/eod/history');
        await eodHistory.waitForLoaded();

        for (const [entry, status] of [[toApprove, 'Approved'], [toReject, 'Rejected']] as const) {

            await eodHistory.filterByDates(entry.displayDate, entry.displayDate);

            await expect.poll(async () => (await eodHistory.pageEntries())[0]?.status, { message: `Status of ${entry.displayDate}` }).toContain(status);

        }

    });

});
