import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';

const view = approvalsData.views.escalated;
const team = approvalsData.views.team;
const projectManager = navigationData.roles.find(role => role.role === view.role)!;
const superAdmin = navigationData.roles.find(role => role.role === team.role)!;

// Escalations cannot be created by a test (they start after the hours set in Business Rules), so this decides the escalations that are pending.
// It needs two of them and decides them for good: when there are fewer the test is skipped, not failed
test('Sync-8 | Verify project manager decision on escalated approval', { tag: '@regression' }, async ({ sidebar, approvals, signInAs }) => {

    test.setTimeout(300000);

    await signInAs(superAdmin);

    await sidebar.clickLink(team.path);
    await approvals.waitForLoaded();

    const teamPendingBefore = await approvals.tabCount('Pending');

    await signInAs(projectManager);

    await sidebar.clickLink(view.path);
    await approvals.waitForLoaded();

    const projects = await approvals.filterOptions('Project');
    const pending = await approvals.collectCards(projects);

    test.skip(pending.length < 2, 'The project manager needs two pending escalations to approve one and reject the other');

    const [toApprove, toReject] = pending;

    const approvedBefore = await approvals.tabCount('Approved');
    const rejectedBefore = await approvals.tabCount('Rejected');

    await test.step('Approve an escalated entry', async () => {

        await approvals.approveEntry(toApprove.text);

        expect(await approvals.tabCount('Pending')).toBe(pending.length - 1);
        expect(await approvals.tabCount('Approved')).toBe(approvedBefore + 1);

        await approvals.openTab('Approved');

        const decided = (await approvals.collectCards(projects)).find(card => card.employeeId === toApprove.employeeId && card.date === toApprove.date && card.project === toApprove.project);

        expect(decided, 'The approved entry in the Approved tab').toBeDefined();
        expect(decided!.decided).toBe(true);

        await approvals.openTab('Pending');

    });

    await test.step('Reject an escalated entry with a reason', async () => {

        const index = await approvals.cardIndexWith(toReject.text, projects);

        expect(index, 'The entry to reject is still pending').toBeGreaterThanOrEqual(0);

        await approvals.rejectEntry(toReject.text, approvalsData.rejectionReason);

        expect(await approvals.tabCount('Pending')).toBe(pending.length - 2);
        expect(await approvals.tabCount('Rejected')).toBe(rejectedBefore + 1);

        await approvals.openTab('Rejected');

        const decided = (await approvals.collectCards(projects)).find(card => card.employeeId === toReject.employeeId && card.date === toReject.date && card.project === toReject.project);

        expect(decided, 'The rejected entry in the Rejected tab').toBeDefined();
        expect(decided!.rejectionReason).toBe(approvalsData.rejectionReason);

    });

    await test.step('Both entries are gone from the pending approvals of the Super Admin', async () => {

        await signInAs(superAdmin);

        await sidebar.clickLink(team.path);
        await approvals.waitForLoaded();

        expect(await approvals.tabCount('Pending')).toBe(teamPendingBefore - 2);

        const teamProjects = await approvals.filterOptions('Project');
        const remaining = await approvals.collectCards(teamProjects);

        for (const decided of [toApprove, toReject]) {

            expect(remaining.some(card => card.employeeId === decided.employeeId && card.date === decided.date && card.project === decided.project),
                `${decided.employee} on ${decided.date} is still pending`).toBe(false);

        }

    });

});
