import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';

type View = { role: string; path: string; heading: string; filters: string[] };

const views: View[] = [approvalsData.views.team, ...approvalsData.views.reporting, approvalsData.views.escalated];

const approvalPaths = [...new Set([
    approvalsData.views.team.path,
    ...approvalsData.views.reporting.map(view => view.path),
    approvalsData.views.escalated.path,
])];

// A reviewer never gets their own EOD to approve: it is not listed and the reviewer is not offered as an employee to filter by.
// Roles without an approvals menu must not reach the pages by typing the address either
test('Sync-8 | Verify reviewer cannot approve own EOD and approval pages are restricted by role', { tag: '@sanity' }, async ({ page, sidebar, approvals, signInAs }) => {

    test.setTimeout(480000);

    for (const view of views) {

        await test.step(`${view.role}: ${view.heading}`, async () => {

            const reviewer = navigationData.roles.find(role => role.role === view.role)!;

            await signInAs(reviewer);

            await sidebar.clickLink(view.path);
            await approvals.waitForLoaded();

            for (const tab of approvalsData.tabs) {

                await approvals.openTab(tab);

                for (const card of await approvals.collectCards()) {

                    expect(card.employee, `${tab} entry of ${card.employee}`).not.toBe(reviewer.displayName);

                }

            }

            expect(await approvals.filterOptions('Employee')).not.toContain(reviewer.displayName);

        });

    }


    for (const roleName of approvalsData.noAccessRoles) {

        const role = navigationData.roles.find(item => item.role === roleName)!;

        await test.step(`${roleName}: no approvals in the menu and no access by address`, async () => {

            await signInAs(role);

            const menuPaths = await sidebar.getLinkPaths();

            for (const path of approvalPaths) {

                expect(menuPaths, `${path} in the ${roleName} menu`).not.toContain(path);

            }

            for (const path of approvalPaths) {

                await page.goto(path);

                // The page is not shown: no tabs and no entries to review, whatever the app does instead
                await page.waitForLoadState('networkidle');

                await expect(approvals.tab('Pending')).toHaveCount(0);
                await expect(approvals.reviewButtons).toHaveCount(0);

            }

        });

    }


});
