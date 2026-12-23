import { test, expect, navigationData, approvalsData } from '../../fixtures/approvals-fixtures';
import { addDays, dayMonthYear } from '../../utils/Dateutil';

const view = approvalsData.views.team;
const reviewer = navigationData.roles.find(role => role.role === view.role)!;

// Every page that has approvals, for the review dialog
const views = [approvalsData.views.team, ...approvalsData.views.reporting, approvalsData.views.escalated];

// The values to filter by are taken from the cards on the page, so the test does not depend on who has entries.
// Opening and closing the review dialog changes nothing, so this test is safe on any data
test('Sync-8 | Verify approvals list, tabs, filters, sorting and review dialog', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, approvals, signInAs }) => {

    test.setTimeout(420000);

    await signInAs(reviewer);

    await sidebar.clickLink(view.path);
    await approvals.waitForLoaded();

    await test.step('Title, description and the Pending, Approved and Rejected tabs are shown', async () => {

        await expect(approvals.heading).toHaveText(view.heading);
        await expect(approvals.main).toContainText(view.subtitle);

        const tabNames = (await approvals.tabs.allInnerTexts()).map(text => text.split('\n')[0].trim());

        expect(tabNames).toEqual(approvalsData.tabs);

        await expect(approvals.tab('Pending')).toHaveAttribute('aria-selected', 'true');

    });

    await test.step('Pending count matches the list, the pagination and the sidebar badge', async () => {

        const pending = await approvals.tabCount('Pending');
        const pagination = await approvals.getPagination();
        const cards = await approvals.getCards();

        expect(pagination.total).toBe(pending);
        expect(cards.length).toBe(pagination.to - Math.max(pagination.from, 1) + (pending > 0 ? 1 : 0));
        expect(cards.length).toBeLessThanOrEqual(pending);

        const badge = Number((await sidebar.linkByPath(view.path).innerText()).match(/(\d+)\s*$/)?.[1] ?? 0);

        expect(badge, 'Count badge of the Approvals menu item').toBe(pending);

    });

    await test.step('Each card shows the employee, the date, the hours and the tasks', async () => {

        const projects = await approvals.filterOptions('Project');
        const cards = await approvals.getCards(projects);

        for (const card of cards) {

            expect(card.employee, 'Employee').not.toBe('');
            expect(card.employeeId, `Employee id of ${card.employee}`).toMatch(/^NF-\d+$/);

            // Entries of a daily log are not tied to a project
            if (!card.text.includes('Daily log')) {

                expect(card.project, `Project of ${card.employee}`).not.toBeNull();

            }

            expect(card.date, `Date of ${card.employee}`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(card.loggedHours, `Hours of ${card.employee}`).toBeGreaterThan(0);

            // The hours of the tasks add up to the hours logged
            expect(card.taskHours, `Task hours of ${card.employee}`).toBeCloseTo(card.loggedHours, 1);

            await expect(approvals.reviewButtons.filter({ hasText: 'Review' }).first()).toBeVisible();

        }

    });

    await test.step('Approved and Rejected tabs list their entries or show the empty state', async () => {

        for (const tab of ['Approved', 'Rejected']) {

            await approvals.expectTabContent(tab, approvalsData.emptyStates[tab as 'Approved' | 'Rejected']);

        }

        await approvals.openTab('Pending');

    });


    const total = await approvals.tabCount('Pending');

    expect(total, 'The Super Admin needs pending entries to filter').toBeGreaterThan(0);

    const projectOptions = await approvals.filterOptions('Project');
    const allCards = await approvals.collectCards(projectOptions);
    // Entries of a daily log have no project, so the sample is one that has a project to filter by
    const sample = allCards.find(card => card.project !== null)!;

    expect(sample, 'The Super Admin needs a pending entry of a project').toBeDefined();

    await test.step('Search shows only the matching employee and No match shows nothing', async () => {

        await approvals.search(sample.employee);

        const found = await approvals.collectCards(projectOptions);

        expect(found.length).toBeGreaterThan(0);

        for (const card of found) {

            expect(card.employee.toLowerCase()).toContain(sample.employee.toLowerCase());

        }

        await approvals.search(approvalsData.noMatchSearch);

        await expect(approvals.reviewButtons).toHaveCount(0);

        await approvals.search('');

        expect((await approvals.getPagination()).total).toBe(total);

    });

    await test.step('Employee filter lists the employees and shows only the selected employee', async () => {

        const employees = await approvals.filterOptions('Employee');

        // Every employee with a pending entry can be selected
        for (const name of new Set(allCards.map(card => card.employee))) {

            expect(employees).toContain(name);

        }

        await approvals.selectFilterOption('Employee', sample.employee);

        const filtered = await approvals.collectCards(projectOptions);

        expect(filtered.length).toBe(allCards.filter(card => card.employee === sample.employee).length);

        for (const card of filtered) {

            expect(card.employee).toBe(sample.employee);

        }

        await approvals.clearFilterOption('Employee', sample.employee);

        expect((await approvals.getPagination()).total).toBe(total);

    });

    await test.step('Project filter shows only the entries of the selected project', async () => {

        const project = sample.project!;

        expect(project).toBeTruthy();

        await approvals.selectFilterOption('Project', project);

        const filtered = await approvals.collectCards(projectOptions);

        expect(filtered.length).toBe(allCards.filter(card => card.project === project).length);

        for (const card of filtered) {

            expect(card.project).toBe(project);

        }

        await approvals.clearFilterOption('Project', project);

        expect((await approvals.getPagination()).total).toBe(total);

    });

    await test.step('Category filter shows only the entries of the selected category', async () => {

        const categories = await approvals.filterOptions('Category');

        // The category of the sample entry is the one of its task
        const category = categories.find(option => sample.text.includes(option))!;

        expect(category, 'Category of the first entry').toBeTruthy();

        await approvals.selectFilterOption('Category', category);

        const filtered = await approvals.collectCards(projectOptions);

        expect(filtered.length).toBeGreaterThan(0);

        for (const card of filtered) {

            expect(card.text).toContain(category);

        }

        await approvals.clearFilterOption('Category', category);

        expect((await approvals.getPagination()).total).toBe(total);

    });

    await test.step('Filters together narrow the list further', async () => {

        await approvals.selectFilterOption('Employee', sample.employee);
        await approvals.selectFilterOption('Project', sample.project!);

        const filtered = await approvals.collectCards(projectOptions);

        expect(filtered.length).toBe(allCards.filter(card => card.employee === sample.employee && card.project === sample.project).length);

        // One button clears all the filters
        await approvals.clearAllFilters();

        await expect.poll(async () => (await approvals.getPagination()).total, { message: 'Clearing the filter shows every entry again' }).toBe(total);

        await expect(approvals.main.getByRole('button', { name: 'Clear all filters' })).toHaveCount(0);

    });

    await test.step('Sorting orders the entries by submission time, hours and employee name', async () => {

        // Latest first sorts by when the entry was submitted, which is not the date of the entry
        await approvals.sortBy(approvalsData.sortOptions.latest);

        let cards = (await approvals.getCards(projectOptions)).filter(card => card.submittedAge !== null);

        for (let index = 1; index < cards.length; index++) {

            expect(cards[index - 1].submittedAge!, 'Latest first').toBeLessThanOrEqual(cards[index].submittedAge!);

        }

        await approvals.sortBy(approvalsData.sortOptions.oldest);

        cards = (await approvals.getCards(projectOptions)).filter(card => card.submittedAge !== null);

        for (let index = 1; index < cards.length; index++) {

            expect(cards[index - 1].submittedAge!, 'Oldest first').toBeGreaterThanOrEqual(cards[index].submittedAge!);

        }

        const signature = (items: typeof cards) => items.map(card => `${card.employee}|${card.loggedHours}`).sort();
        const before = signature(await approvals.getCards(projectOptions));

        await approvals.sortBy(approvalsData.sortOptions.hours);

        // What "Most hours" sorts by is not clear (the hours of the entry or of the whole day, see doubts.txt), so what is checked is that the
        // sort only reorders: the same entries are shown, none lost and none twice. The order that was seen is kept as an annotation
        await expect.poll(async () => {

            cards = await approvals.getCards(projectOptions);

            return signature(cards).length;

        }, { message: 'The entries are listed again after the sort' }).toBe(before.length);

        expect(signature(cards), 'Sorting by hours keeps the same entries').toEqual(before);

        test.info().annotations.push({ type: 'most hours order', description: cards.map(card => `${card.loggedHours}h`).join(', ') });

        await approvals.sortBy(approvalsData.sortOptions.name);

        cards = await approvals.getCards(projectOptions);

        for (let index = 1; index < cards.length; index++) {

            expect(cards[index - 1].employee.localeCompare(cards[index].employee), 'Employee A-Z').toBeLessThanOrEqual(0);

        }

    });

    // The list does not change with the dates on the Pending tab (see doubts.txt), so this checks the date picker itself
    await test.step('Date picker offers Today, Yesterday and a custom range', async () => {

        const today = new Date();
        const yesterday = addDays(today, -1);
        const shown = (date: Date) => dayMonthYear(date).replace(/^0/, '');

        await expect(approvals.dateButton()).toHaveText('All dates');

        await approvals.dateButton().click();

        await page.getByRole('button', { name: 'Yesterday', exact: true }).click();

        await expect(approvals.dateButton()).toContainText(`Yesterday, ${shown(yesterday)}`);

        await approvals.dateButton().click();

        await page.getByRole('button', { name: 'Today', exact: true }).click();

        await expect(approvals.dateButton()).toContainText(`Today, ${shown(today)}`);

        // Custom range: the button shows the chosen day
        await approvals.dateButton().click();

        await page.locator('input[type="date"]').nth(0).fill(sample.date);
        await page.locator('input[type="date"]').nth(1).fill(sample.date);

        await page.getByRole('button', { name: 'Apply' }).click();

        const [year, month, day] = sample.date.split('-').map(Number);

        await expect(approvals.dateButton()).toContainText(shown(new Date(year, month - 1, day)));

    });


    for (const view of views) {

        await test.step(`${view.role}: ${view.heading} review dialog`, async () => {

            await signInAs(navigationData.roles.find(role => role.role === view.role)!);

            await sidebar.clickLink(view.path);
            await approvals.waitForLoaded();

            const pending = await approvals.tabCount('Pending');

            if (pending === 0) {

                test.info().annotations.push({ type: 'no pending entries', description: `${view.role} ${view.path}: the dialog was not checked` });

                return;

            }

            const projects = view.filters.includes('Project') ? await approvals.filterOptions('Project') : [];
            const card = (await approvals.getCards(projects))[0];

            await approvals.openReview(0);

            await test.step('The dialog shows the entry of the card', async () => {

                await expect(approvals.dialog).toContainText(card.employee);
                await expect(approvals.dialog).toContainText(card.employeeId);

                if (card.project) {

                    await expect(approvals.dialog).toContainText(card.project);

                }

                const logged = card.text.match(/\d+h(?: \d+m)? logged/)![0];

                await expect(approvals.dialog).toContainText(logged);

                // The task hours of the card are in the dialog too
                for (const hours of card.text.match(/(?<=\| )\d+(\.\d+)?h(?= \|)/g) ?? []) {

                    await expect(approvals.dialog).toContainText(hours);

                }

            });

            await test.step('The dialog offers the actions of this page', async () => {

                for (const action of view.dialogButtons) {

                    await expect(approvals.dialog.getByRole('button', { name: action, exact: true })).toBeVisible();

                }

                // Nothing else than the actions and the close button. Request Clarification is only offered to the reporting manager of the employee, and an entry that already has a thread offers View clarification chat instead
                const buttons = (await approvals.dialog.getByRole('button').allInnerTexts()).map(text => text.trim()).filter(text => text !== '');

                expect([...view.dialogButtons, ...approvalsData.optionalDialogButtons]).toEqual(expect.arrayContaining(buttons));

            });

            await test.step('Closing the dialog changes nothing', async () => {

                // The close button is the one without a name
                await approvals.dialog.getByRole('button').first().click();

                await expect(approvals.dialog).toHaveCount(0);

                await approvals.openReview(0);
                await approvals.closeDialog();

                expect(await approvals.tabCount('Pending')).toBe(pending);
                expect((await approvals.getCards(projects))[0].text).toBe(card.text);

            });

        });

    }


});
