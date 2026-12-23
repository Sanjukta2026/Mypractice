import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';
import type { ApprovalCard } from '../../pages/Approvalspage';

const view = approvalsData.views.escalated;
const superAdmin = navigationData.roles.find(role => role.role === approvalsData.views.team.role)!;
const projectManager = navigationData.roles.find(role => role.role === view.role)!;

// Escalation starts after the hours set in Business Rules, so it cannot be triggered by a test.
// This checks the escalations that exist: the project manager's list, and that every role sees the same escalated entries
const key = (card: ApprovalCard) => `${card.employeeId}|${card.date}|${card.project}|${card.loggedHours}`;

test('Sync-8 | Verify escalated approvals for project manager and escalation visibility', { tag: ['@sanity', '@regression'] }, async ({ sidebar, approvals, signInAs }) => {

    test.setTimeout(300000);

    // The Super Admin sees every escalation of the team
    await signInAs(superAdmin);

    await sidebar.clickLink(approvalsData.views.team.path);
    await approvals.waitForLoaded();

    const teamProjects = await approvals.filterOptions('Project');
    const teamCards = await approvals.collectCards(teamProjects);

    await signInAs(projectManager);

    await sidebar.clickLink(view.path);
    await approvals.waitForLoaded();

    const pending = await approvals.tabCount('Pending');

    await test.step('Title, description, tabs and filters are shown', async () => {

        await expect(approvals.heading).toHaveText(view.heading);
        await expect(approvals.main).toContainText(view.subtitle);

        expect((await approvals.tabs.allInnerTexts()).map(text => text.split('\n')[0].trim())).toEqual(approvalsData.tabs);

        for (const filter of view.filters) {

            await expect(approvals.filterButton(filter)).toBeVisible();

        }

        await expect(approvals.sort).toBeVisible();

    });

    await test.step('Every pending entry is an escalation with its team lead', async () => {

        expect((await approvals.getPagination()).total).toBe(pending);

        const projects = await approvals.filterOptions('Project');
        const cards = await approvals.collectCards(projects);

        expect(cards.length).toBe(pending);

        for (const card of cards) {

            expect(card.escalated, `${card.employee} on ${card.date} is shown as escalated`).toBe(true);
            expect(card.teamLead, `Team lead of ${card.employee} on ${card.date}`).toBeTruthy();
            expect(card.project, `Project of ${card.employee} on ${card.date}`).not.toBeNull();
            expect(card.loggedHours).toBeGreaterThan(0);

        }

        // The sidebar badge counts the same pending entries
        const badge = Number((await sidebar.linkByPath(view.path).innerText()).match(/(\d+)\s*$/)?.[1] ?? 0);

        expect(badge, 'Count badge of the Escalated Approvals menu item').toBe(pending);

    });

    await test.step('Team Lead filter shows only the entries of the selected team lead', async () => {

        if (pending === 0) {

            test.info().annotations.push({ type: 'step not checked', description: 'No pending escalations' });

            return;

        }

        const projects = await approvals.filterOptions('Project');
        const all = await approvals.collectCards(projects);

        const leads = await approvals.filterOptions('Team Lead');

        // Every team lead of a pending entry can be selected
        for (const lead of new Set(all.map(card => card.teamLead))) {

            expect(leads).toContain(lead);

        }

        const lead = all[0].teamLead!;

        await approvals.selectFilterOption('Team Lead', lead);

        const filtered = await approvals.collectCards(projects);

        expect(filtered.length).toBe(all.filter(card => card.teamLead === lead).length);

        for (const card of filtered) {

            expect(card.teamLead).toBe(lead);

        }

        await approvals.clearFilterOption('Team Lead', lead);

        expect((await approvals.getPagination()).total).toBe(pending);

    });

    await test.step('Approved tab shows the decided date of each entry', async () => {

        const approved = await approvals.expectTabContent('Approved', approvalsData.emptyStates.Approved);

        if (approved > 0) {

            for (const card of await approvals.collectCards()) {

                expect(card.decided, `${card.employee} on ${card.date} shows its decided date`).toBe(true);
                expect(card.rejectionReason).toBeNull();

            }

        }

    });

    await test.step('Rejected tab shows the decided date and the reason of each entry', async () => {

        const rejected = await approvals.expectTabContent('Rejected', approvalsData.emptyStates.Rejected);

        if (rejected > 0) {

            for (const card of await approvals.collectCards()) {

                expect(card.decided, `${card.employee} on ${card.date} shows its decided date`).toBe(true);
                expect(card.rejectionReason, `Rejection reason of ${card.employee} on ${card.date}`).toBeTruthy();

            }

        }

    });


    const escalatedProjects = await approvals.filterOptions('Project');

    await approvals.openTab('Pending');

    const escalatedCards = await approvals.collectCards([...new Set([...teamProjects, ...escalatedProjects])]);

    const toProjectManager = teamCards.filter(card => card.escalatedTo === projectManager.displayName);
    const toOthers = teamCards.filter(card => card.escalatedTo && card.escalatedTo !== projectManager.displayName);

    const escalatedKeys = new Set(escalatedCards.map(key));

    await test.step('Entries escalated to the project manager are in the Escalated Approvals list', async () => {

        if (toProjectManager.length === 0) {

            test.info().annotations.push({ type: 'step not checked', description: 'Nothing is escalated to the project manager' });

            return;

        }

        for (const card of toProjectManager) {

            expect(escalatedKeys.has(key(card)), `${card.employee} on ${card.date} (${card.project}) escalated to ${card.escalatedTo}`).toBe(true);

        }

    });

    await test.step('Entries escalated to somebody else are not in the list', async () => {

        for (const card of toOthers) {

            expect(escalatedKeys.has(key(card)), `${card.employee} on ${card.date} (${card.project}) escalated to ${card.escalatedTo}`).toBe(false);

        }

    });

    await test.step('Every escalated entry of the project manager is also in the Super Admin approvals', async () => {

        const teamKeys = new Set(teamCards.map(key));

        for (const card of escalatedCards) {

            expect(teamKeys.has(key(card)), `${card.employee} on ${card.date} (${card.project})`).toBe(true);

        }

    });


});
