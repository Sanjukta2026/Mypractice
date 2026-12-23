import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';
import { waitForStableText } from '../../utils/Pageutil';

type View = { role: string; path: string; heading: string; filters: string[] };

const views: View[] = [approvalsData.views.team, ...approvalsData.views.reporting, approvalsData.views.escalated];

const approvalPaths = [...new Set([
    approvalsData.views.team.path,
    ...approvalsData.views.reporting.map(view => view.path),
    approvalsData.views.escalated.path,
])];

// A reviewer never gets their own EOD to approve: it is not listed and the reviewer is not offered as an employee to filter by.
// Roles without an approvals menu must not reach the pages by typing the address either
test('Sync-8 | Verify reviewer cannot approve own EOD and approval pages are restricted by role', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, approvals, signInAs }) => {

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


    // The approvals link of the Team Lead views is given to a person by the application (capability-gated, a person leads a project or has
    // reportees), so what is checked is that the menu and the address agree: no link and the address does not open the page, or a link and it does
    for (const roleName of approvalsData.noAccessRoles) {

        const role = navigationData.roles.find(item => item.role === roleName)!;

        await test.step(`${roleName}: approvals in the menu and by address agree`, async () => {

            await signInAs(role);

            const menuPaths = await sidebar.getLinkPaths();

            const granted = approvalPaths.filter(path => menuPaths.includes(path));

            if (granted.length > 0) {

                // The person has the capability: the link opens the Team Lead approvals, and it does not list their own entries
                test.info().annotations.push({ type: 'approvals granted', description: `${roleName} has ${granted.join(', ')} in the menu` });

                for (const path of granted) {

                    await sidebar.clickLink(path);
                    await approvals.waitForLoaded();

                    for (const tab of approvalsData.tabs) {

                        await approvals.openTab(tab);

                        for (const card of await approvals.collectCards()) expect(card.employee, `${tab} entry of ${card.employee}`).not.toBe(role.displayName);

                    }

                }

                return;

            }

            for (const path of approvalPaths) {

                await page.goto(path);

                // The page is not shown: no tabs and no entries to review, whatever the app does instead
                await waitForStableText(page.locator('main'));

                await expect(approvals.tab('Pending')).toHaveCount(0);
                await expect(approvals.reviewButtons).toHaveCount(0);

            }

        });

    }


});
