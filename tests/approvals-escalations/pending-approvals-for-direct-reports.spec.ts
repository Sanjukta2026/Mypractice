import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';

// The same page for every reviewer with direct reports: it shows their own direct reports, so nothing is fixed to a person
test('Sync-8 | Verify pending approvals for direct reports', { tag: '@regression' }, async ({ sidebar, approvals, signInAs }) => {

    test.setTimeout(240000);

    for (const view of approvalsData.views.reporting) {

        await test.step(`${view.role}: ${view.heading}`, async () => {

            await signInAs(navigationData.roles.find(role => role.role === view.role)!);

            await sidebar.clickLink(view.path);
            await approvals.waitForLoaded();

            await test.step('Title, description and tabs are shown', async () => {

                await expect(approvals.heading).toHaveText(view.heading);
                await expect(approvals.main).toContainText(view.subtitle);

                expect((await approvals.tabs.allInnerTexts()).map(text => text.split('\n')[0].trim())).toEqual(approvalsData.tabs);

                await expect(approvals.filterButton('Employee')).toBeVisible();

                // Every sort order is offered
                await expect.poll(() => approvals.sort.locator('option').allInnerTexts()).toEqual(expect.arrayContaining(Object.values(approvalsData.sortOptions)));

            });

            const pending = await approvals.tabCount('Pending');

            await test.step('Tabs list the entries of the direct reports or show the empty state', async () => {

                for (const tab of approvalsData.tabs) {

                    await approvals.expectTabContent(tab, approvalsData.emptyStates[tab as keyof typeof approvalsData.emptyStates]);

                }

                await approvals.openTab('Pending');

            });

            await test.step('Pending entries show the employee, the date and the hours, and match the sidebar badge', async () => {

                const badge = Number((await sidebar.linkByPath(view.path).innerText()).match(/(\d+)\s*$/)?.[1] ?? 0);

                expect(badge, 'Count badge of the Pending Approvals menu item').toBe(pending);

                const cards = await approvals.collectCards();

                expect(cards.length).toBe(pending);

                for (const card of cards) {

                    expect(card.employee).not.toBe('');
                    expect(card.employeeId).toMatch(/^NF-\d+$/);
                    expect(card.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
                    expect(card.loggedHours).toBeGreaterThan(0);

                }

            });

            await test.step('Employee filter and search show only the selected direct report', async () => {

                if (pending === 0) {

                    test.info().annotations.push({ type: 'no pending entries', description: `${view.role}: filter and search were not checked` });

                    return;

                }

                const cards = await approvals.collectCards();
                const employee = cards[0].employee;

                await approvals.selectFilterOption('Employee', employee);

                for (const card of await approvals.collectCards()) {

                    expect(card.employee).toBe(employee);

                }

                await approvals.clearFilterOption('Employee', employee);

                await approvals.search(employee);

                for (const card of await approvals.collectCards()) {

                    expect(card.employee.toLowerCase()).toContain(employee.toLowerCase());

                }

                await approvals.search('');

                expect((await approvals.getPagination()).total).toBe(pending);

            });

        });

    }

});
