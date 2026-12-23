import { test, expect, navigationData } from '../../fixtures/dashboard-fixtures';

const superAdmin = navigationData.roles.find(role => role.role === 'Super Admin')!;
const admin = navigationData.roles.find(role => role.role === 'Admin')!;

test('Sync-4 | Verify executive dashboard insights, KPI cards and allocation reconcile with the source modules', { tag: ['@sanity', '@regression'] }, async ({ page, sidebar, executiveDashboard, projectsList, unallocatedResources, adminDashboard, signInAs }) => {

    test.setTimeout(240000);

    await signInAs(superAdmin);
    await executiveDashboard.waitForLoaded();

    await test.step('Insights, utilization lists, allocation and attention projects agree with the cards', async () => {

        await executiveDashboard.selectRange('This month');
        await executiveDashboard.waitForLoaded();

        // The summary sentence has to catch up with the card before the numbers are compared
        await expect.poll(async () => (await executiveDashboard.getComplianceInsight()).missing)
            .toBe(await executiveDashboard.kpiNumber('Missing EODs'));

        const insights = await executiveDashboard.getInsights();
        const portfolio = await executiveDashboard.getPortfolio();
        const allocation = await executiveDashboard.getAllocation();
        const lists = await executiveDashboard.getUtilizedLists();
        const attention = await executiveDashboard.getAttentionRows();

        const utilization = await executiveDashboard.kpiNumber('Overall Utilization');
        const under = await executiveDashboard.kpiNumber('Under-utilized');
        const over = await executiveDashboard.kpiNumber('Over-utilized');
        const unallocated = await executiveDashboard.kpiNumber('Unallocated Resources');

        // Every sentence repeats a number that is also shown elsewhere on the page
        expect(insights).toContain(`${portfolio.Active} active project(s) are currently in progress out of ${portfolio.Total} total`);
        // The sentence writes one decimal (100.0%), the card may not
        expect(insights).toMatch(new RegExp(`Overall resource utilization is ${utilization}(\\.0)?% for the selected period`));
        expect(insights).toContain(`${under} resource(s) are currently under-utilized`);
        expect(insights).toContain(`${unallocated} employee(s) currently have no active project allocation`);
        expect(insights).toContain(`${attention.length} project(s) currently require attention`);

        // Over- and under-utilized resources are the ones outside 60% and 100%
        expect(utilization).toBeGreaterThanOrEqual(0);
        expect(lists.highest.length).toBeGreaterThan(0);
        expect(lists.lowest.length).toBeGreaterThan(0);

        expect(lists.highest).toEqual([...lists.highest].sort((a, b) => b - a));
        expect(lists.lowest).toEqual([...lists.lowest].sort((a, b) => a - b));

        // The lists only show a few resources, so the cards can count more but never less
        expect(lists.lowest.filter(percent => percent < 60).length).toBe(Math.min(under, lists.lowest.length));
        expect(lists.highest.filter(percent => percent > 100).length).toBe(Math.min(over, lists.highest.length));

        // The Unallocated Resources card is the "No active allocation" figure
        expect(allocation.unallocated).toBe(unallocated);
        expect(allocation.allocated).toBeGreaterThan(0);

        // A project that needs attention for "no active resource" has no resources in the allocation list
        for (const row of attention) {

            expect(row.reason.length, `${row.project} has a reason`).toBeGreaterThan(0);

            if (/no active resource/i.test(row.reason)) {
                expect(allocation.byProject[row.project], `${row.project} has no allocated resources`).toBeUndefined();
            }

        }

        expect(attention.length).toBeLessThanOrEqual(portfolio.Total);

    });

    await test.step('Recent Activity pages through every event', async () => {

        const first = await executiveDashboard.getActivityPage();

        expect(first.from).toBe(1);

        let page = first;

        for (let guard = 0; guard < 20 && page.to < page.total; guard++) {

            const previousTo = page.to;

            await executiveDashboard.nextActivityPage.click();

            await expect.poll(async () => (await executiveDashboard.getActivityPage()).from).toBe(previousTo + 1);

            page = await executiveDashboard.getActivityPage();

            expect(page.total).toBe(first.total);

        }

        expect(page.to).toBe(first.total);

        await expect(executiveDashboard.nextActivityPage).toBeDisabled();

        while ((await executiveDashboard.getActivityPage()).from > 1) {
            await executiveDashboard.previousActivityPage.click();
        }

        await expect(executiveDashboard.previousActivityPage).toBeDisabled();

    });

    const cards: { label: string; url: RegExp }[] = [
        { label: 'EOD Compliance', url: /\/admin\/reportee\/pm\/eod\?tab=missing/ },
        { label: 'Missing EODs', url: /\/admin\/reportee\/pm\/eod\?tab=missing/ },
        { label: 'Overall Utilization', url: /\/admin\/reportee\/pm\/utilization$/ },
        { label: 'Under-utilized', url: /\/admin\/reportee\/pm\/utilization\?status=under/ },
        { label: 'Over-utilized', url: /\/admin\/reportee\/pm\/utilization\?status=over/ },
        { label: 'Unallocated Resources', url: /\/admin\/unallocated-resources/ },
    ];

    for (const card of cards) {

        await test.step(`${card.label} card opens its page`, async () => {

            await page.goto(superAdmin.homePath);
            await executiveDashboard.waitForLoaded();

            await executiveDashboard.kpiCard(card.label).click();

            await expect(page).toHaveURL(card.url);

            if (card.label === 'Missing EODs') {

                await expect(page.getByRole('heading', { name: 'EOD Reports' })).toBeVisible();

                // The Missing EOD tab lists how many employees have gaps in the selected period
                await page.getByRole('button', { name: /^Missing EOD$/ }).or(page.getByRole('tab', { name: /^Missing EOD$/ })).first().click();

                await expect(executiveDashboard.main).toContainText(/\d+ employees?\s*·\s*\d+ missing days? in range/, { timeout: 60000 });

            }

        });

    }

    await test.step('Project portfolio, allocation per project and attention projects match the project list', async () => {

        await page.goto(superAdmin.homePath);
        await executiveDashboard.waitForLoaded();

        const portfolio = await executiveDashboard.getPortfolio();
        const allocation = await executiveDashboard.getAllocation();
        const attention = await executiveDashboard.getAttentionRows();

        await sidebar.clickLink('/admin/reportee/pm/projects');
        await projectsList.waitForLoaded();

        const projects = await projectsList.getProjects();

        expect(await projectsList.total()).toBe(portfolio.Total);
        expect(projects).toHaveLength(portfolio.Total);

        // Each status in the portfolio equals the number of projects with that status
        for (const status of ['Active', 'On Hold', 'Completed', 'Inactive']) {
            expect(projects.filter(project => project.status === status), `${status} projects`).toHaveLength(portfolio[status]);
        }

        // The resources allocated to a project never exceed the headcount of that project in the list
        for (const [name, resources] of Object.entries(allocation.byProject)) {
            const headcount = projects.find(project => project.name === name)?.headcount;

            expect(headcount, `${name} is in the project list`).toBeDefined();
            expect(resources, `${name} resources`).toBeLessThanOrEqual(headcount!);
        }

        // Projects that need attention are real projects
        for (const row of attention) {
            expect(projects.map(project => project.name), `${row.project} is in the project list`).toContain(row.project);
        }

    });

    await test.step('Unallocated Resources card matches the unallocated employees list', async () => {

        await sidebar.clickLink(superAdmin.homePath);
        await executiveDashboard.waitForLoaded();

        const unallocatedKpi = await executiveDashboard.kpiNumber('Unallocated Resources');

        await executiveDashboard.kpiCard('Unallocated Resources').click();

        await expect(page).toHaveURL(/\/admin\/unallocated-resources/);
        await unallocatedResources.waitForLoaded();

        expect(await unallocatedResources.total()).toBe(unallocatedKpi);

        // One row for every employee that is counted
        await expect(unallocatedResources.rows).toHaveCount(unallocatedKpi);

    });

    await test.step('Workforce numbers match what the Admin sees for the same users', async () => {

        await page.goto(superAdmin.homePath);
        await executiveDashboard.waitForLoaded();

        const roleCounts = await executiveDashboard.getRoleCounts();
        const activeInactive = await executiveDashboard.getActiveInactive();

        await signInAs(admin);
        await adminDashboard.waitForLoaded();

        const total = await adminDashboard.kpiValue('Total Users');
        const active = await adminDashboard.kpiValue('Active Users');
        const inactive = await adminDashboard.kpiValue('Inactive Users');

        expect(activeInactive).toEqual({ total, active, inactive });

        await adminDashboard.selectGroup('Role');

        expect((await adminDashboard.getBreakdownByName()).byName).toEqual(roleCounts);

    });

});

